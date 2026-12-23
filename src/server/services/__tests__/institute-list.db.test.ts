import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, memberships, programs } from "@/server/db/schema.server"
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

const bs = (name: string, code: string) => ({
  name,
  code,
  level: "undergraduate" as const,
})
const list: Array<ListedInstitute> = [
  {
    name: "KMU Institute of Physical Medicine and Rehabilitation, Peshawar",
    shortName: "IPMR",
    status: "constituent",
    city: "Peshawar",
    programs: [
      bs("Bachelor of Science in Occupational Therapy", "BSOT"),
      bs("Bachelor of Science in Audiology", "BSAUD"),
    ],
  },
  {
    name: "Govt. College of Nursing, Bannu",
    shortName: "GCN",
    status: "affiliated",
    city: "Bannu",
    programs: [bs("Bachelor of Science in Nursing", "BSN")],
  },
  {
    name: "Govt. College of Nursing, Kohat",
    shortName: "GCN",
    status: "affiliated",
    city: "Kohat",
    programs: [],
  },
]

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
  ])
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
  // IPMR already runs BS OT under its own name.
  await testDb().insert(programs).values({
    id: "prg_ot",
    instituteId: "ins_ipmr",
    code: "BSOT",
    name: "BS Occupational Therapy",
    level: "undergraduate",
    createdAt: at,
    updatedAt: at,
  })
})

describe("seedInstituteList", () => {
  it("adds the missing institutes in setup with no admin, their missing programs, and is safe to run again", async () => {
    expect(await seedInstituteList(t.deps, kmu, list)).toEqual({
      added: [
        { code: "GCN", name: "Govt. College of Nursing, Bannu" },
        { code: "GCN2", name: "Govt. College of Nursing, Kohat" },
      ],
      kept: 1,
      programsAdded: 2,
    })
    const rows = await testDb().select().from(institutes)
    expect(rows).toHaveLength(3)
    expect(rows.find((r) => r.code === "GCN2")).toMatchObject({
      stage: "setting_up",
      status: "affiliated",
      city: "Kohat",
    })
    expect(await testDb().select().from(memberships)).toEqual([])
    const progs = await testDb().select().from(programs)
    expect(progs.map((p) => p.code).sort()).toEqual(["BSAUD", "BSN", "BSOT"])
    // The existing program keeps its name.
    expect(progs.find((p) => p.code === "BSOT")?.name).toBe(
      "BS Occupational Therapy"
    )

    expect(await seedInstituteList(t.deps, kmu, list)).toEqual({
      added: [],
      kept: 3,
      programsAdded: 0,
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
