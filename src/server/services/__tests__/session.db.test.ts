import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { memberships, profiles } from "@/server/db/schema.server"
import { requestPasswordReset, signIn } from "@/server/services/session.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["memberships", "profiles"]))

const password = "PINE-7341-RIVER"

async function supervisorWithSlip(expiresInMs: number) {
  const t = testDeps()
  const { userId } = await t.auth.port.admin.createUser({
    name: "Dr. Asma Qureshi",
    email: "asma@example.com",
    password,
  })
  await testDb()
    .insert(profiles)
    .values({
      id: userId,
      fullName: "Dr. Asma Qureshi",
      email: "asma@example.com",
      addedVia: "slip",
      mustChangePassword: true,
      oneTimeExpiresAt: new Date(Date.now() + expiresInMs),
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  await testDb().insert(memberships).values({
    id: "mem_s",
    userId,
    role: "supervisor",
    instituteId: null,
    status: "active",
    createdAt: new Date(),
  })
  return t
}

describe("signIn", () => {
  it("sends a slip user to choose a password", async () => {
    const t = await supervisorWithSlip(60_000)
    expect(await signIn(t.deps, "asma@example.com", password)).toEqual({
      to: "/first-sign-in",
    })
  })

  it("refuses an expired slip and signs the user out again", async () => {
    const t = await supervisorWithSlip(-60_000)
    await expect(
      signIn(t.deps, "asma@example.com", password)
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("expired"),
    })
    expect(await t.auth.port.currentUser()).toBeNull()
  })

  it("sends a person with a chosen password to their home", async () => {
    const t = await supervisorWithSlip(60_000)
    await testDb().update(profiles).set({ mustChangePassword: false })
    expect(await signIn(t.deps, "asma@example.com", password)).toEqual({
      to: "/supervisor",
    })
    const [p] = await testDb().select().from(profiles)
    expect(p!.lastSignInAt).toBeInstanceOf(Date)
  })

  it("refuses a wrong password", async () => {
    const t = await supervisorWithSlip(60_000)
    await expect(
      signIn(t.deps, "asma@example.com", "wrong-password")
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })
})

describe("password reset request", () => {
  it("sends the link only after the bot check passes", async () => {
    const pass = await supervisorWithSlip(60_000)
    await requestPasswordReset(pass.deps, "asma@example.com", "ok", null)
    expect(pass.auth.sent).toEqual([
      { kind: "reset", email: "asma@example.com", path: "/reset-password" },
    ])

    const fail = testDeps({ turnstile: { verify: async () => false } })
    await expect(
      requestPasswordReset(fail.deps, "asma@example.com", "bad", null)
    ).rejects.toMatchObject({ code: "VALIDATION" })
    expect(fail.auth.sent).toEqual([])
  })
})
