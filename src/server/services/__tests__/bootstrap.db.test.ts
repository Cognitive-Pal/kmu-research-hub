import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog, memberships, profiles } from "@/server/db/schema.server"
import { bootstrapKmuAdmin } from "@/server/services/staff.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["memberships", "profiles", "audit_log"]))

const nadia = { fullName: "Dr. Nadia Rehman", email: "nadia@example.com" }

describe("bootstrapKmuAdmin", () => {
  it("creates the first KMU admin with a slip password they must change", async () => {
    const t = testDeps()
    const r = await bootstrapKmuAdmin(t.deps, nadia)
    expect(r.password).toMatch(/^[A-Z]+-\d{4}-[A-Z]+$/)
    expect(t.auth.users.get(r.userId)?.password).toBe(r.password)
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, r.userId))
    expect(p).toMatchObject({ addedVia: "bootstrap", mustChangePassword: true })
    const [m] = await testDb().select().from(memberships)
    expect(m).toMatchObject({ role: "kmu_admin", instituteId: null })
    const [a] = await testDb().select().from(auditLog)
    expect(a).toMatchObject({ actorId: null, action: "kmu_admin.bootstrapped" })
  })

  it("refuses a second KMU admin unless asked for one", async () => {
    const t = testDeps()
    await bootstrapKmuAdmin(t.deps, nadia)
    const other = { fullName: "Dr. Omar Khan", email: "omar@example.com" }
    await expect(bootstrapKmuAdmin(t.deps, other)).rejects.toMatchObject({
      code: "CONFLICT",
    })
    await bootstrapKmuAdmin(t.deps, { ...other, another: true })
    expect(await testDb().select().from(memberships)).toHaveLength(2)
  })
})
