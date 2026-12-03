import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { DEFAULT_RULES } from "@/domain/rules"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { profiles, universityRules } from "@/server/db/schema.server"
import {
  readRules,
  ruleHistory,
  updateRules,
} from "@/server/services/rules.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"

afterAll(closeTestDb)

const kmu: Viewer = {
  userId: "usr_kmu",
  name: "Dr. Nadia Rehman",
  email: "n@example.com",
  memberships: [{ role: "kmu_admin", instituteId: null }],
  mustChangePassword: false,
  slipExpired: false,
}
const admin: Viewer = {
  ...kmu,
  userId: "usr_admin",
  memberships: [{ role: "institute_admin", instituteId: "ins_ipmr" }],
}

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "university_rules",
    "rule_versions",
    "audit_log",
    "profiles",
  ])
  const at = new Date()
  await testDb().insert(universityRules).values({
    id: "current",
    rules: DEFAULT_RULES,
    version: 1,
    updatedAt: at,
    updatedBy: null,
  })
  await testDb().insert(profiles).values({
    id: "usr_kmu",
    fullName: "Dr. Nadia Rehman",
    email: "n@example.com",
    addedVia: "bootstrap",
    createdAt: at,
    updatedAt: at,
  })
  t = testDeps()
})

describe("university rules", () => {
  it("applies a valid change, bumps the version and records it with its note", async () => {
    await updateRules(t.deps, kmu, {
      patch: { maxStudents: 10 },
      note: "Pilot groups stay small.",
      expectedVersion: 1,
    })
    const r = await readRules(t.deps)
    expect(r.version).toBe(2)
    expect(r.rules.maxStudents).toBe(10)
    expect(r.updatedBy).toBe("usr_kmu")
    const history = await ruleHistory(t.deps, kmu)
    expect(history[0]).toMatchObject({
      version: 2,
      note: "Pilot groups stay small.",
      by: "Dr. Nadia Rehman",
      changes: [{ key: "maxStudents", from: 20, to: 10 }],
    })
  })

  it("refuses a block limit at or below the warning", async () => {
    await expect(
      updateRules(t.deps, kmu, {
        patch: { blockAt: 50 },
        note: "Try it lower.",
        expectedVersion: 1,
      })
    ).rejects.toMatchObject({
      code: "VALIDATION",
      issues: { blockAt: expect.any(String) },
    })
  })

  it("refuses a change made on a stale version", async () => {
    await updateRules(t.deps, kmu, {
      patch: { maxStudents: 10 },
      note: "First change.",
      expectedVersion: 1,
    })
    await expect(
      updateRules(t.deps, kmu, {
        patch: { maxStudents: 12 },
        note: "Second change.",
        expectedVersion: 1,
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("is only for the KMU admin", async () => {
    await expect(
      updateRules(t.deps, admin, {
        patch: { maxStudents: 10 },
        note: "Not mine to change.",
        expectedVersion: 1,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(ruleHistory(t.deps, admin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})
