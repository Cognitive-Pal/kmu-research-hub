import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  institutes,
  memberships,
  profiles,
  programs,
  research,
  students,
} from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import {
  addInstitute,
  listInstitutes,
  reactivateInstitute,
  suspendInstitute,
} from "@/server/services/institutes.server"
import { requestDetails } from "@/server/services/institutes-requests.server"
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
const someAdmin: Viewer = {
  ...kmu,
  userId: "usr_x",
  memberships: [{ role: "institute_admin", instituteId: "ins_other" }],
}
const iphss = {
  name: "Institute of Public Health and Social Sciences",
  code: "IPHSS",
  status: "constituent",
  city: "Peshawar",
  focal: {
    name: "Bilal Hussain",
    email: "bilal@example.com",
    password: "Peshawar-2026",
  },
} as const

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "research",
    "students",
    "supervisors",
    "invitations",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
    "jobs_outbox",
    "counters",
  ])
  t = testDeps()
})

describe("addInstitute", () => {
  it("creates the institute in setup and the focal person's account with the password KMU chose", async () => {
    const r = await addInstitute(t.deps, kmu, iphss)
    const [inst] = await testDb()
      .select()
      .from(institutes)
      .where(eq(institutes.id, r.instituteId))
    expect(inst?.stage).toBe("setting_up")
    const ms = await testDb().select().from(memberships)
    expect(ms).toContainEqual(
      expect.objectContaining({
        role: "institute_admin",
        instituteId: r.instituteId,
      })
    )
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.email, "bilal@example.com"))
    expect(t.auth.users.get(p!.id)?.password).toBe("Peshawar-2026")
    // A one-time password: the focal person chooses their own at first sign-in.
    expect(p).toMatchObject({ addedVia: "slip", mustChangePassword: true })
    expect(p?.oneTimeExpiresAt).toBeInstanceOf(Date)
    expect(r.slip).toMatchObject({
      name: "Bilal Hussain",
      designation: "Institute admin",
      instituteCode: "IPHSS",
      email: "bilal@example.com",
      password: "Peshawar-2026",
    })
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    expect(t.mailer.outbox).toEqual([])
  })

  it("refuses a taken code, a taken focal email and anyone but the KMU admin", async () => {
    await addInstitute(t.deps, kmu, iphss)
    await expect(
      addInstitute(t.deps, kmu, {
        ...iphss,
        focal: { ...iphss.focal, name: "C D", email: "c@example.com" },
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "The code IPHSS is already used by another institute.",
    })
    await expect(
      addInstitute(t.deps, kmu, { ...iphss, code: "NEW" })
    ).rejects.toMatchObject({ code: "CONFLICT" })
    expect(await testDb().select().from(institutes)).toHaveLength(1)
    await expect(
      addInstitute(t.deps, someAdmin, { ...iphss, code: "NEW" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("requestDetails", () => {
  it("names the invited admin of an institute KMU added, until they sign in", async () => {
    const { instituteId } = await addInstitute(t.deps, kmu, iphss)
    const d = await requestDetails(t.deps, kmu, instituteId)
    expect(d.admins).toEqual([
      { name: "Bilal Hussain", email: "bilal@example.com", joined: false },
    ])
    await testDb()
      .update(profiles)
      .set({ firstSignInAt: new Date() })
      .where(eq(profiles.email, "bilal@example.com"))
    const after = await requestDetails(t.deps, kmu, instituteId)
    expect(after.admins[0]?.joined).toBe(true)
  })
})

describe("listInstitutes", () => {
  it("lists institutes with stage counts and students asking for unlisted institutes", async () => {
    const { instituteId } = await addInstitute(t.deps, kmu, {
      ...iphss,
      code: "AAA",
      name: "Alpha Institute",
    })
    const at = new Date()
    await testDb().insert(programs).values({
      id: "prg_1",
      instituteId,
      code: "DPT",
      name: "Doctor of Physical Therapy",
      level: "undergraduate",
      createdAt: at,
      updatedAt: at,
    })
    for (const [id, name] of [
      ["usr_s1", "Swat College"],
      ["usr_s2", "swat college"],
      ["usr_s3", "Mardan Institute"],
    ] as const) {
      await testDb()
        .insert(profiles)
        .values({
          id,
          fullName: id,
          email: `${id}@example.com`,
          addedVia: "self",
          createdAt: at,
          updatedAt: at,
        })
      await testDb().insert(students).values({
        userId: id,
        otherInstituteName: name,
        otherInstituteCity: "Mingora",
        detailsCompletedAt: at,
        createdAt: at,
        updatedAt: at,
      })
    }
    for (const [id, stage] of [
      ["res_1", "title_approved"],
      ["res_2", "completed"],
      ["res_3", "draft"],
    ] as const)
      await testDb()
        .insert(research)
        .values({
          id,
          source: "submitted",
          instituteId,
          programId: "prg_1",
          title: `Title ${id}`,
          titleNorm: `title ${id}`,
          stage,
          version: 1,
          createdAt: at,
          updatedAt: at,
        })
    const r = await listInstitutes(t.deps, kmu, { stage: "all" })
    expect(r.counts).toMatchObject({ setting_up: 1, live: 0, requested: 0 })
    expect(r.institutes[0]).toMatchObject({
      code: "AAA",
      stage: "setting_up",
      programs: 1,
      supervisors: 0,
      students: 0,
      research: 2,
    })
    expect(r.unlistedRequests[0]).toMatchObject({ students: 2 })
    expect(
      (await listInstitutes(t.deps, kmu, { stage: "live" })).institutes
    ).toHaveLength(0)
    expect(
      (await listInstitutes(t.deps, kmu, { stage: "all", search: "alph" }))
        .institutes
    ).toHaveLength(1)
    await expect(
      listInstitutes(t.deps, someAdmin, { stage: "all" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("suspendInstitute", () => {
  it("suspends and reactivates back to the stage it came from", async () => {
    const { instituteId } = await addInstitute(t.deps, kmu, iphss)
    await expect(
      suspendInstitute(t.deps, someAdmin, instituteId, "Letter withdrawn")
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await suspendInstitute(t.deps, kmu, instituteId, "Letter withdrawn")
    const stage = async () =>
      (
        await testDb()
          .select({ stage: institutes.stage })
          .from(institutes)
          .where(eq(institutes.id, instituteId))
      )[0]?.stage
    expect(await stage()).toBe("suspended")
    await reactivateInstitute(t.deps, kmu, instituteId)
    expect(await stage()).toBe("setting_up")
  })
})
