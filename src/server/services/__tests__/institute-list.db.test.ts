import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, memberships } from "@/server/db/schema.server"
import { seedInstituteList } from "@/server/services/institute-list.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"
import type { ListedInstitute } from "@/domain/institute-list"

afterAll(closeTestDb)

const kmu: Viewer = {
  userId: "usr_kmu",
  name: "Dr. Nadia Rehman",
  email: "n@example.com",
  memberships: [{ role: "kmu_admin", instituteId: null }],
  mustChangePassword: false,
  slipExpired: false,
}

const list: Array<ListedInstitute> = [
  {
    name: "KMU Institute of Physical Medicine and Rehabilitation, Peshawar",
    shortName: "IPMR",
    status: "constituent",
    city: "Peshawar",
  },
  {
    name: "Govt. College of Nursing, Bannu",
    shortName: "GCN",
    status: "affiliated",
    city: "Bannu",
  },
  {
    name: "Govt. College of Nursing, Kohat",
    shortName: "GCN",
    status: "affiliated",
    city: "Kohat",
  },
]

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb(["memberships", "profiles", "institutes", "audit_log"])
  t = testDeps()
  const at = new Date()
  // The pilot added IPMR under a shorter name.
  await testDb().insert(institutes).values({
    id: "ins_ipmr",
    name: "Institute of Physical Medicine and Rehabilitation",
    code: "IPMR",
    status: "constituent",
    city: "Peshawar",
    stage: "live",
    createdAt: at,
    updatedAt: at,
  })
})

describe("seedInstituteList", () => {
  it("adds the missing institutes in setup with no admin, and is safe to run again", async () => {
    expect(await seedInstituteList(t.deps, kmu, list)).toEqual({
      added: [
        { code: "GCN", name: "Govt. College of Nursing, Bannu" },
        { code: "GCN2", name: "Govt. College of Nursing, Kohat" },
      ],
      kept: 1,
    })
    const rows = await testDb().select().from(institutes)
    expect(rows).toHaveLength(3)
    expect(rows.find((r) => r.code === "GCN2")).toMatchObject({
      stage: "setting_up",
      status: "affiliated",
      city: "Kohat",
    })
    expect(await testDb().select().from(memberships)).toEqual([])

    expect(await seedInstituteList(t.deps, kmu, list)).toEqual({
      added: [],
      kept: 3,
    })
  })

  it("refuses anyone but a KMU admin", async () => {
    const other: Viewer = {
      ...kmu,
      memberships: [{ role: "institute_admin", instituteId: "ins_ipmr" }],
    }
    await expect(seedInstituteList(t.deps, other, list)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})
