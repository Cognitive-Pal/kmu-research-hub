import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import {
  authAccounts,
  authSessions,
  authVerifications,
} from "@/server/db/schema.server"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { betterAuthPort } from "../better-auth.server"

/** One browser's cookies. Swap `jar` to act from another device. */
let jar = new Map<string, string>()
const flags = new Map<string, Record<string, unknown>>()

vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeaders: () =>
    new Headers({
      "x-forwarded-for": "203.0.113.9",
      cookie: [...jar]
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join("; "),
    }),
  setCookie: (name: string, value: string, o: { maxAge?: number }) => {
    flags.set(name, o)
    if (o.maxAge === 0) jar.delete(name)
    else jar.set(name, value)
  },
}))

/** A new port per request, as on Workers. */
const auth = (origin = "http://localhost:3000") =>
  betterAuthPort({
    db: testDb(),
    secret: "only-a-test-secret-0123456789-abcdefghij",
    origin,
  })

const EMAIL = "sana@example.com"
const PASSWORD = "first-password-1"
const NEXT = "second-password-2"
const WRONG = { code: "VALIDATION", message: "Email or password is incorrect." }

const makeUser = async (email = EMAIL) =>
  (
    await auth().admin.createUser({
      name: "Sana Khan",
      email,
      password: PASSWORD,
    })
  ).userId

beforeEach(async () => {
  jar = new Map()
  flags.clear()
  await resetTestDb(["auth_users", "auth_verifications"])
})
afterAll(closeTestDb)

describe("betterAuthPort", () => {
  it("signs up, stays signed in, and signs out", async () => {
    const { userId } = await auth().signUp("Sana Khan", EMAIL, PASSWORD)
    expect(userId).toMatch(/^usr_/)
    expect(await auth().currentUser()).toEqual({
      id: userId,
      name: "Sana Khan",
      email: EMAIL,
    })
    await auth().signOut()
    expect(jar.size).toBe(0)
    expect(await auth().currentUser()).toBeNull()
    expect(await testDb().select().from(authSessions)).toHaveLength(0)
  })

  it("signs in whatever the email's case, with httpOnly cookies and no stored IP", async () => {
    const id = await makeUser("Sana@Example.com")
    expect(await auth().signIn("SANA@example.com", PASSWORD)).toMatchObject({
      id,
      email: EMAIL,
    })
    const [cookie] = flags.values()
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "lax" })
    const [session] = await testDb().select().from(authSessions)
    expect(session!.ipAddress).toBeFalsy()
  })

  it("marks cookies secure on https", async () => {
    await makeUser()
    await auth("https://hub.example").signIn(EMAIL, PASSWORD)
    expect([...flags.values()].every((f) => f.secure)).toBe(true)
  })

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await makeUser()
    await expect(auth().signIn(EMAIL, "nope-nope-nope")).rejects.toMatchObject(
      WRONG
    )
    await expect(
      auth().signIn("nobody@example.com", PASSWORD)
    ).rejects.toMatchObject(WRONG)
  })

  it("ignores a forged session cookie", async () => {
    await makeUser()
    await auth().signIn(EMAIL, PASSWORD)
    for (const [k, v] of jar) jar.set(k, `${v.split(".")[0]}.forged`)
    expect(await auth().currentUser()).toBeNull()
  })

  it("ends the new session when the same request signs out again", async () => {
    await makeUser()
    const port = auth()
    await port.signIn(EMAIL, PASSWORD)
    jar = new Map() // the request itself carried no cookie
    await port.signOut()
    expect(await testDb().select().from(authSessions)).toHaveLength(0)
  })

  it("refuses a second account with the same email", async () => {
    await makeUser()
    await expect(makeUser("SANA@example.com")).rejects.toMatchObject({
      code: "CONFLICT",
    })
    await expect(auth().signUp("Other", EMAIL, PASSWORD)).rejects.toMatchObject(
      { code: "CONFLICT" }
    )
  })

  it("stores passwords only as hashes", async () => {
    await makeUser()
    const [account] = await testDb().select().from(authAccounts)
    expect(account!.password).not.toContain(PASSWORD)
  })

  it("resets a password once, with a hashed token, and signs out every device", async () => {
    await makeUser()
    await auth().signIn(EMAIL, PASSWORD)
    const token = await auth().passwordResetToken("Sana@example.com")
    expect(token).toBeTruthy()
    const [row] = await testDb().select().from(authVerifications)
    expect(row!.identifier).not.toContain(token)

    await auth().resetPassword(token!, NEXT)
    expect(await auth().currentUser()).toBeNull()
    await expect(auth().signIn(EMAIL, PASSWORD)).rejects.toMatchObject(WRONG)
    await auth().signIn(EMAIL, NEXT)
    await expect(auth().resetPassword(token!, PASSWORD)).rejects.toMatchObject({
      code: "VALIDATION",
      message: "This link has expired. Ask for a new one.",
    })
  })

  it("refuses an expired reset token", async () => {
    await makeUser()
    const token = await auth().passwordResetToken(EMAIL)
    await testDb()
      .update(authVerifications)
      .set({ expiresAt: new Date(Date.now() - 1000) })
    await expect(auth().resetPassword(token!, NEXT)).rejects.toMatchObject({
      code: "VALIDATION",
    })
  })

  it("has no reset token for an unknown email", async () => {
    expect(await auth().passwordResetToken("nobody@example.com")).toBeNull()
  })

  it("changes the own password, keeps this device and signs out the others", async () => {
    await makeUser()
    await auth().signIn(EMAIL, PASSWORD)
    const phone = jar
    jar = new Map()
    await auth().signIn(EMAIL, PASSWORD)
    await expect(
      auth().changeOwnPassword("wrong-password", NEXT)
    ).rejects.toMatchObject(WRONG)
    await auth().changeOwnPassword(PASSWORD, NEXT)
    expect(await auth().currentUser()).not.toBeNull()
    jar = phone
    expect(await auth().currentUser()).toBeNull()
    await auth().signIn(EMAIL, NEXT)
  })

  it("bans at once and lets the person back in after an unban", async () => {
    const id = await makeUser()
    await auth().signIn(EMAIL, PASSWORD)
    await auth().admin.banUser(id, "left")
    expect(await auth().currentUser()).toBeNull()
    await expect(auth().signIn(EMAIL, PASSWORD)).rejects.toMatchObject(WRONG)
    await auth().admin.unbanUser(id)
    await auth().signIn(EMAIL, PASSWORD)
  })

  it("lets an admin set a password, also for an account that has none", async () => {
    const id = await makeUser()
    await auth().admin.setUserPassword(id, NEXT)
    await auth().signIn(EMAIL, NEXT)
    await testDb().delete(authAccounts)
    await auth().admin.setUserPassword(id, PASSWORD)
    await auth().signIn(EMAIL, PASSWORD)
  })

  it("changes name and email, but not to an email in use", async () => {
    const id = await makeUser()
    await makeUser("taken@example.com")
    await expect(
      auth().admin.updateUser(id, { name: "S", email: "Taken@example.com" })
    ).rejects.toMatchObject({ code: "CONFLICT" })
    await auth().admin.updateUser(id, { name: "S", email: "New@example.com" })
    expect(await auth().admin.findUserId("new@example.com")).toBe(id)
    expect(await auth().admin.findUserId(EMAIL)).toBeNull()
  })
})
