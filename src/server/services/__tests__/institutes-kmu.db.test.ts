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
import { editInstitute } from "@/server/services/institutes-edit.server"
import { requestDetails } from "@/server/services/institutes-requests.server"
import { testDeps } from "@/server/__tests__/helpers"
import { INSTITUTE_PAGE_SIZE } from "@/domain/institutes"
import type { Viewer } from "@/domain/authz"
import type { InstituteListInput } from "@/domain/institutes"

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
const list = (f: Partial<InstituteListInput> = {}, viewer = kmu) =>
  listInstitutes(t.deps, viewer, { stage: "all", q: "", page: 1, ...f })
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
    // The password stays theirs: no forced change, no expiry.
    expect(p).toMatchObject({
      mustChangePassword: false,
      oneTimeExpiresAt: null,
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

describe("addInstitute without a focal person", () => {
  it("adds the institute in setup with no admin and no account", async () => {
    const { focal: _, ...bare } = iphss
    const { instituteId } = await addInstitute(t.deps, kmu, bare)
    expect((await requestDetails(t.deps, kmu, instituteId)).admins).toEqual([])
    expect(await testDb().select().from(profiles)).toEqual([])
    const r = await list()
    expect(r.institutes[0]).toMatchObject({ code: "IPHSS", admins: 0 })
  })
})

describe("requestDetails", () => {
  it("names the invited admin of an institute KMU added, until they sign in", async () => {
    const { instituteId } = await addInstitute(t.deps, kmu, iphss)
    const d = await requestDetails(t.deps, kmu, instituteId)
    expect(d.admins).toMatchObject([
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
    const r = await list()
    expect(r.counts).toMatchObject({ setting_up: 1, live: 0, requested: 0 })
    expect(r.institutes[0]).toMatchObject({
      code: "AAA",
      stage: "setting_up",
      programs: 1,
      supervisors: 0,
      students: 0,
      research: 2,
      admins: 1,
    })
    expect(r.unlistedRequests[0]).toMatchObject({ students: 2 })
    expect((await list({ stage: "live" })).institutes).toHaveLength(0)
    expect((await list({ q: "alph" })).institutes).toHaveLength(1)
    await expect(list({}, someAdmin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})

describe("listInstitutes paging and search", () => {
  beforeEach(async () => {
    const { focal: _, ...bare } = iphss
    for (let i = 1; i <= INSTITUTE_PAGE_SIZE + 2; i++)
      await addInstitute(t.deps, kmu, {
        ...bare,
        name: `College ${String(i).padStart(2, "0")} of Nursing`,
        code: `C${i}`,
        city: i === 1 ? "Abbottabad" : "Peshawar",
      })
  })

  it("returns one page at a time with the total and how many lack an admin", async () => {
    const first = await list()
    expect(first.institutes).toHaveLength(INSTITUTE_PAGE_SIZE)
    expect(first.institutes[0]?.code).toBe("C1")
    expect(first.total).toBe(INSTITUTE_PAGE_SIZE + 2)
    expect(first.withoutAdmin).toBe(INSTITUTE_PAGE_SIZE + 2)
    const second = await list({ page: 2 })
    expect(second.institutes.map((r) => r.code)).toEqual([
      `C${INSTITUTE_PAGE_SIZE + 1}`,
      `C${INSTITUTE_PAGE_SIZE + 2}`,
    ])
  })

  it("matches every word against the name, code or city", async () => {
    const byCity = await list({ q: "abbott" })
    expect(byCity.institutes.map((r) => r.code)).toEqual(["C1"])
    expect(byCity.total).toBe(1)
    expect((await list({ q: "nursing 03" })).institutes).toHaveLength(1)
    expect((await list({ q: "c12" })).institutes.map((r) => r.code)).toEqual([
      "C12",
    ])
    expect((await list({ q: "100%" })).total).toBe(0)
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

describe("editInstitute", () => {
  const edit = async (
    overrides: { focal?: Record<string, string | undefined> } & Record<
      string,
      unknown
    > = {}
  ) => {
    const { instituteId } = await addInstitute(t.deps, kmu, iphss)
    const [admin] = (await requestDetails(t.deps, kmu, instituteId)).admins
    const input = {
      instituteId,
      name: "Institute of Public Health",
      code: "IPH",
      status: "affiliated" as const,
      city: "Mardan",
      ...overrides,
      focal: {
        userId: admin!.userId,
        name: "Bilal Khan",
        email: "bilal.khan@example.com",
        ...overrides.focal,
      },
    }
    return { instituteId, userId: admin!.userId, input }
  }

  it("changes the institute, the focal person's name and email, and sets a new password", async () => {
    const { instituteId, userId, input } = await edit({
      focal: { password: "Mardan-new-2026" },
    })
    await editInstitute(t.deps, kmu, input)

    const [inst] = await testDb()
      .select()
      .from(institutes)
      .where(eq(institutes.id, instituteId))
    expect(inst).toMatchObject({
      name: "Institute of Public Health",
      code: "IPH",
      status: "affiliated",
      city: "Mardan",
    })
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, userId))
    expect(p).toMatchObject({
      fullName: "Bilal Khan",
      email: "bilal.khan@example.com",
    })
    expect(t.auth.users.get(userId)).toMatchObject({
      name: "Bilal Khan",
      email: "bilal.khan@example.com",
      password: "Mardan-new-2026",
    })
  })

  it("keeps the password when none is given", async () => {
    const { userId, input } = await edit()
    await editInstitute(t.deps, kmu, input)
    expect(t.auth.users.get(userId)?.password).toBe("Peshawar-2026")
  })

  it("refuses an email another account holds", async () => {
    await addInstitute(t.deps, kmu, {
      ...iphss,
      code: "OTHER",
      focal: { ...iphss.focal, email: "taken@example.com" },
    })
    const { input } = await edit({ focal: { email: "taken@example.com" } })
    await expect(editInstitute(t.deps, kmu, input)).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { "focal.email": expect.any(String) },
    })
  })

  it("makes the first admin of an institute that has none", async () => {
    const { focal: _, ...bare } = iphss
    const { instituteId } = await addInstitute(t.deps, kmu, bare)
    await editInstitute(t.deps, kmu, {
      instituteId,
      name: bare.name,
      code: bare.code,
      status: bare.status,
      city: bare.city,
      newFocal: iphss.focal,
    })
    const [admin] = (await requestDetails(t.deps, kmu, instituteId)).admins
    expect(admin).toMatchObject({ email: "bilal@example.com" })
    expect(t.auth.users.get(admin!.userId)?.password).toBe("Peshawar-2026")
  })

  it("refuses a second admin, and a new admin's email another account holds, before changing anything", async () => {
    const { instituteId, input } = await edit()
    const { focal: _, ...rest } = input
    await expect(
      editInstitute(t.deps, kmu, {
        ...rest,
        newFocal: { ...iphss.focal, email: "second@example.com" },
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })

    const { focal: __, ...bare } = iphss
    const other = await addInstitute(t.deps, kmu, { ...bare, code: "OTHER" })
    await expect(
      editInstitute(t.deps, kmu, {
        instituteId: other.instituteId,
        name: "Renamed",
        code: "OTHER",
        status: bare.status,
        city: bare.city,
        newFocal: iphss.focal,
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { "newFocal.email": expect.any(String) },
    })
    const [inst] = await testDb()
      .select()
      .from(institutes)
      .where(eq(institutes.id, other.instituteId))
    expect(inst?.name).toBe(bare.name)
    expect(instituteId).toBeTruthy()
  })

  it("refuses someone who is not that institute's admin, and anyone but KMU", async () => {
    const { input } = await edit()
    await expect(
      editInstitute(t.deps, kmu, {
        ...input,
        focal: { ...input.focal, userId: "usr_nobody" },
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(editInstitute(t.deps, someAdmin, input)).rejects.toMatchObject(
      { code: "FORBIDDEN" }
    )
  })
})
