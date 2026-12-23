import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { memberships, profiles } from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { requestPasswordReset, signIn } from "@/server/services/session.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["memberships", "profiles", "jobs_outbox"]))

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
    expect(
      await signIn(t.deps, {
        email: "asma@example.com",
        password,
        as: "supervisor",
      })
    ).toEqual({
      to: "/first-sign-in",
    })
  })

  it("refuses an expired slip and signs the user out again", async () => {
    const t = await supervisorWithSlip(-60_000)
    await expect(
      signIn(t.deps, { email: "asma@example.com", password, as: "supervisor" })
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("expired"),
    })
    expect(await t.auth.port.currentUser()).toBeNull()
  })

  it("sends a person with a chosen password to their home", async () => {
    const t = await supervisorWithSlip(60_000)
    await testDb().update(profiles).set({ mustChangePassword: false })
    expect(
      await signIn(t.deps, {
        email: "asma@example.com",
        password,
        as: "supervisor",
      })
    ).toEqual({
      to: "/supervisor",
    })
    const [p] = await testDb().select().from(profiles)
    expect(p!.lastSignInAt).toBeInstanceOf(Date)
  })

  it("refuses a wrong password", async () => {
    const t = await supervisorWithSlip(60_000)
    await expect(
      signIn(t.deps, {
        email: "asma@example.com",
        password: "wrong-password",
        as: "supervisor",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })
})

describe("signIn as a chosen role", () => {
  it("refuses an account without the chosen role after the password check, and signs it out", async () => {
    const t = await supervisorWithSlip(60_000)
    await testDb().update(profiles).set({ mustChangePassword: false })
    for (const as of ["student", "institute_admin", "kmu_admin"] as const) {
      await expect(
        signIn(t.deps, { email: "asma@example.com", password, as })
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: expect.stringContaining("cannot sign in as"),
      })
      expect(await t.auth.port.currentUser()).toBeNull()
    }
    const [p] = await testDb().select().from(profiles)
    expect(p!.lastSignInAt).toBeNull()
  })

  it("checks the role of a sign-in slip too, before the first password change", async () => {
    const t = await supervisorWithSlip(60_000)
    await expect(
      signIn(t.deps, { email: "asma@example.com", password, as: "student" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect(await t.auth.port.currentUser()).toBeNull()
  })

  it("says only that the password is wrong when it is, whatever the role", async () => {
    const t = await supervisorWithSlip(60_000)
    await expect(
      signIn(t.deps, {
        email: "asma@example.com",
        password: "wrong-password",
        as: "kmu_admin",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("refuses a deactivated role", async () => {
    const t = await supervisorWithSlip(60_000)
    await testDb().update(profiles).set({ mustChangePassword: false })
    await testDb().update(memberships).set({ status: "deactivated" })
    await expect(
      signIn(t.deps, { email: "asma@example.com", password, as: "supervisor" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("sends a person with several roles to the home of the one they chose", async () => {
    const t = await supervisorWithSlip(60_000)
    await testDb().update(profiles).set({ mustChangePassword: false })
    const [p] = await testDb().select().from(profiles)
    await testDb().insert(memberships).values({
      id: "mem_a",
      userId: p!.id,
      role: "institute_admin",
      instituteId: null,
      status: "active",
      createdAt: new Date(),
    })
    expect(
      await signIn(t.deps, {
        email: "asma@example.com",
        password,
        as: "supervisor",
      })
    ).toEqual({ to: "/supervisor" })
    expect(
      await signIn(t.deps, {
        email: "asma@example.com",
        password,
        as: "institute_admin",
      })
    ).toEqual({ to: "/admin" })
  })
})

describe("password reset request", () => {
  it("emails our own reset link only after the bot check passes", async () => {
    const pass = await supervisorWithSlip(60_000)
    await requestPasswordReset(pass.deps, "asma@example.com", "ok", null)
    await drainPendingJobs(testDb(), pass.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    const [mail] = pass.mailer.outbox
    expect(mail?.to).toBe("asma@example.com")
    expect(mail?.text).toContain(
      "/reset-password?token=reset-asma%40example.com"
    )

    const fail = testDeps({ turnstile: { verify: async () => false } })
    await expect(
      requestPasswordReset(fail.deps, "asma@example.com", "bad", null)
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("sends nothing, and says nothing, for an email with no account", async () => {
    const t = testDeps()
    await requestPasswordReset(t.deps, "nobody@example.com", "ok", null)
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    expect(t.mailer.outbox).toEqual([])
  })
})
