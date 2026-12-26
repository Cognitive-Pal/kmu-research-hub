import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog, memberships, profiles } from "@/server/db/schema.server"
import { bootstrapKmuAdmin } from "@/server/services/staff.server"
import { signIn } from "@/server/services/session.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["memberships", "profiles", "audit_log"]))

const nadia = {
  fullName: "Dr. Nadia Rehman",
  email: "nadia@example.com",
  password: "walnut-harbour-58",
}

describe("bootstrapKmuAdmin", () => {
  it("creates the first KMU admin with the password we chose, which just works", async () => {
    const t = testDeps()
    const r = await bootstrapKmuAdmin(t.deps, nadia)
    expect(
      await signIn(t.deps, {
        email: nadia.email,
        password: nadia.password,
        as: "kmu_admin",
      })
    ).toEqual({ to: "/kmu" })
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, r.userId))
    expect(p).toMatchObject({
      addedVia: "bootstrap",
      firstSignInAt: expect.any(Date),
    })
    const [m] = await testDb().select().from(memberships)
    expect(m).toMatchObject({ role: "kmu_admin", instituteId: null })
    const [a] = await testDb().select().from(auditLog)
    expect(a).toMatchObject({ actorId: null, action: "kmu_admin.bootstrapped" })
  })

  it("refuses a weak password", async () => {
    const t = testDeps()
    for (const password of ["short", nadia.email])
      await expect(
        bootstrapKmuAdmin(t.deps, { ...nadia, password })
      ).rejects.toMatchObject({ code: "VALIDATION" })
    expect(t.auth.users.size).toBe(0)
  })

  it("refuses a second KMU admin unless asked for one", async () => {
    const t = testDeps()
    await bootstrapKmuAdmin(t.deps, nadia)
    const other = {
      ...nadia,
      fullName: "Dr. Omar Khan",
      email: "omar@example.com",
    }
    await expect(bootstrapKmuAdmin(t.deps, other)).rejects.toMatchObject({
      code: "CONFLICT",
    })
    await bootstrapKmuAdmin(t.deps, { ...other, another: true })
    expect(await testDb().select().from(memberships)).toHaveLength(2)
  })
})
