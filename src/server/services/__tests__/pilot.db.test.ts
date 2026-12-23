import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, memberships, programs } from "@/server/db/schema.server"
import { seedPilot } from "@/server/services/pilot.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"
import type { PilotFile } from "@/domain/pilot"

afterAll(closeTestDb)

const kmu: Viewer = {
  userId: "usr_kmu",
  name: "Dr. Nadia Rehman",
  email: "n@example.com",
  memberships: [{ role: "kmu_admin", instituteId: null }],
  mustChangePassword: false,
  slipExpired: false,
}

const pilot: PilotFile = {
  actorEmail: "n@example.com",
  institutes: [
    {
      name: "Institute of Physical Medicine and Rehabilitation",
      code: "IPMR",
      status: "constituent",
      city: "Peshawar",
      focal: {
        name: "Amna Khan",
        email: "amna@example.com",
        password: "Ipmr-pilot-2026",
      },
      programs: [
        {
          name: "Doctor of Physical Therapy",
          code: "DPT",
          level: "undergraduate",
        },
      ],
    },
    {
      name: "Peshawar Institute of Cardiology",
      code: "PIC",
      status: "constituent",
      city: "Peshawar",
      focal: {
        name: "Imran Ali",
        email: "imran@example.com",
        password: "Pic-pilot-2026",
      },
      programs: [
        { name: "MS Cardiac Perfusion", code: "MSCP", level: "ms_mphil" },
      ],
    },
  ],
}

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "invitations",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
    "jobs_outbox",
  ])
  t = testDeps()
})

describe("seedPilot", () => {
  it("adds each institute in setup with its programs and its focal person as admin", async () => {
    await seedPilot(t.deps, kmu, pilot)
    const insts = await testDb().select().from(institutes)
    expect(insts.map((i) => [i.code, i.stage]).sort()).toEqual([
      ["IPMR", "setting_up"],
      ["PIC", "setting_up"],
    ])
    const progs = await testDb().select().from(programs)
    expect(progs.map((p) => p.code).sort()).toEqual(["DPT", "MSCP"])
    const admins = await testDb().select().from(memberships)
    expect(admins.filter((m) => m.role === "institute_admin")).toHaveLength(2)
  })

  it("is safe to run again and adds only what is missing", async () => {
    await seedPilot(t.deps, kmu, pilot)
    const more = structuredClone(pilot)
    more.institutes[0]?.programs.push({
      name: "MS Neuromuscular Physical Therapy",
      code: "MSNMPT",
      level: "ms_mphil",
    })
    const result = await seedPilot(t.deps, kmu, more)
    expect(result).toEqual([
      {
        code: "IPMR",
        added: false,
        adminAdded: false,
        newPrograms: ["MSNMPT"],
      },
      { code: "PIC", added: false, adminAdded: false, newPrograms: [] },
    ])
    expect(await testDb().select().from(institutes)).toHaveLength(2)
    expect(await testDb().select().from(programs)).toHaveLength(3)
    const admins = await testDb().select().from(memberships)
    expect(admins.filter((m) => m.role === "institute_admin")).toHaveLength(2)
  })

  it("makes the focal person admin of a pilot institute that was seeded without one", async () => {
    const at = new Date()
    await testDb().insert(institutes).values({
      id: "ins_ipmr",
      name: "KMU Institute of Physical Medicine and Rehabilitation, Peshawar",
      code: "IPMR",
      status: "constituent",
      city: "Peshawar",
      stage: "setting_up",
      createdAt: at,
      updatedAt: at,
    })
    const [ipmr] = await seedPilot(t.deps, kmu, pilot)
    expect(ipmr).toMatchObject({ added: false, adminAdded: true })
    const admins = await testDb().select().from(memberships)
    expect(admins).toContainEqual(
      expect.objectContaining({
        role: "institute_admin",
        instituteId: "ins_ipmr",
      })
    )
  })

  it("refuses anyone but a KMU admin", async () => {
    const other: Viewer = {
      ...kmu,
      memberships: [{ role: "institute_admin", instituteId: "ins_other" }],
    }
    await expect(seedPilot(t.deps, other, pilot)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})
