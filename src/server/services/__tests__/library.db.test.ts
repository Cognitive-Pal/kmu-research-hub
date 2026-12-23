import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import { testDeps } from "@/server/__tests__/helpers"
import {
  cosupervisorRequests,
  files,
  profiles,
  programs,
  research,
  researchMembers,
} from "@/server/db/schema.server"
import {
  archiveRecord,
  researchRecord,
  searchLibrary,
  suggestLibrary,
} from "@/server/services/library.server"

const { deps } = testDeps({ now: () => new Date("2026-06-01T00:00:00Z") })
const OSWESTRY =
  "Reliability of the Urdu version of the Oswestry Disability Index"

type Row = typeof research.$inferInsert
const at = new Date()
const row = (id: string, extra: Partial<Row>): Row => ({
  id,
  source: "archive",
  instituteId: "ins_ipmr",
  title: id,
  titleNorm: id,
  stage: "completed",
  version: 1,
  createdAt: at,
  updatedAt: at,
  ...extra,
})

/** 30 records: 28 in the library, plus one draft and one hidden archive row. */
beforeAll(async () => {
  await resetTestDb([
    "cosupervisor_requests",
    "research_members",
    "research",
    "files",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedInstitute(db, { id: "ins_pic", code: "PIC" })
  await db.insert(programs).values([
    {
      id: "prg_mspt",
      instituteId: "ins_ipmr",
      code: "MSPT",
      name: "MS Physical Therapy",
      level: "ms_mphil",
      createdAt: at,
      updatedAt: at,
    },
    {
      id: "prg_bsot",
      instituteId: "ins_pic",
      code: "BSOT",
      name: "BS Occupational Therapy",
      level: "undergraduate",
      createdAt: at,
      updatedAt: at,
    },
  ])
  await seedSupervisor(db, "usr_farah")
  await seedStudent(db, "usr_hira")
  await seedStudent(db, "usr_sana")
  await db.insert(files).values({
    id: "fil_oswestry",
    kind: "thesis_pdf",
    objectKey: "thesis_pdf/fil_oswestry.pdf",
    fileName: "oswestry.pdf",
    contentType: "application/pdf",
    sizeBytes: 3_100_000,
    sha256: "x",
    createdAt: at,
  })

  const programIds = ["prg_dpt", "prg_mspt", "prg_bsot"]
  const filler = Array.from({ length: 25 }, (_, i) =>
    row(`res_gait_${String(i).padStart(2, "0")}`, {
      title: `Gait study ${i} in children`,
      titleNorm: `gait ${i} children`,
      instituteId: i % 3 === 2 ? "ins_pic" : "ins_ipmr",
      programId: programIds[i % 3],
      year: 2014 + (i % 13),
      pdfFileId: i % 3 === 0 ? `fil_gait_${i}` : null,
      supervisorName: "Dr. Imran Ullah",
      keywords: ["Gait"],
    })
  )
  await db.insert(research).values([
    ...filler,
    row("res_oswestry", {
      title: OSWESTRY,
      titleNorm: "reliability urdu version oswestry disability index",
      keywords: ["low back pain"],
      programId: "prg_dpt",
      year: 2020,
      supervisorName: "Dr. Farah Naz",
      studentNames: "Hira Shah",
      pdfFileId: "fil_oswestry",
    }),
    row("res_neck", {
      title: "Ankle sprain in footballers",
      titleNorm: "ankle sprain footballers",
      abstract: "Compared with the Oswestry questionnaire in a small sample.",
      programLabel: "Diploma in Sports Physio",
      year: 2018,
    }),
    row("res_sub", {
      source: "submitted",
      stage: "title_approved",
      title: "Balance training after stroke",
      titleNorm: "balance training after stroke",
      keywords: ["stroke", "balance", "gait"],
      programId: "prg_dpt",
      researchCode: "IPMR-DPT-2025-001",
      supervisorId: "usr_farah",
      leadStudentId: "usr_hira",
      year: 2025,
      approvedAt: at,
    }),
    row("res_draft", {
      source: "submitted",
      stage: "draft",
      title: `${OSWESTRY} draft`,
      titleNorm: "reliability urdu version oswestry disability index draft",
      researchCode: "IPMR-DPT-2025-002",
      leadStudentId: "usr_sana",
    }),
    row("res_hidden", {
      title: `${OSWESTRY} again`,
      titleNorm: "reliability urdu version oswestry disability index again",
      hidden: true,
    }),
  ])
  const member = (id: string, userId: string, role: "lead" | "co_author") => ({
    id,
    researchId: "res_sub",
    userId,
    role,
    status: "joined" as const,
    active: true,
    crossInstitute: false,
    invitedBy: "usr_hira",
    invitedAt: at,
    respondedAt: new Date(at.getTime() + (role === "lead" ? 0 : 1000)),
    createdAt: at,
  })
  await db
    .insert(researchMembers)
    .values([
      member("mbr_2", "usr_sana", "co_author"),
      member("mbr_1", "usr_hira", "lead"),
    ])
  // A co-supervisor from outside KMU: an account with no supervisor row.
  await db.insert(profiles).values({
    id: "usr_ext",
    fullName: "Dr. Omar Siddiqui",
    email: "omar@example.com",
    addedVia: "invitation",
    createdAt: at,
    updatedAt: at,
  })
  await db
    .update(research)
    .set({ coSupervisorId: "usr_ext" })
    .where(eq(research.id, "res_sub"))
  await db.insert(cosupervisorRequests).values({
    id: "csr_1",
    researchId: "res_sub",
    name: "Dr. Omar Siddiqui",
    email: "omar@example.com",
    organisation: "Aga Khan University",
    designation: "Professor",
    reason: "Stroke balance expertise",
    status: "approved",
    requestedBy: "usr_farah",
    decidedAt: at,
    createdAt: at,
  })
})
afterAll(closeTestDb)

const ids = (r: { results: Array<{ id: string }> }) =>
  r.results.map((x) => x.id)

describe("searchLibrary", () => {
  it("lists only library records, newest first, 20 to a page", async () => {
    const first = await searchLibrary(deps, {})
    expect(first.total).toBe(28)
    const filtered = await searchLibrary(deps, { q: "oswestry" })
    expect(filtered.libraryTotal).toBe(28)
    expect(first.results).toHaveLength(20)
    expect(first.results[0]!.year).toBe(2026)
    const second = await searchLibrary(deps, { page: 2 })
    expect(second.results).toHaveLength(8)
    expect([...ids(first), ...ids(second)]).not.toContain("res_draft")
    expect([...ids(first), ...ids(second)]).not.toContain("res_hidden")
  })

  it("offers the four most used keywords of the last year as popular searches", async () => {
    const r = await searchLibrary(deps, {})
    expect(r.popular).toEqual(["gait", "balance", "stroke"])
  })

  it("ranks a title match above an abstract match and keeps drafts and hidden rows out", async () => {
    const r = await searchLibrary(deps, { q: "oswestry" })
    expect(ids(r)).toEqual(["res_oswestry", "res_neck"])
    expect(r.didYouMean).toBeNull()
    expect(r.results[0]).toMatchObject({
      students: "Hira Shah",
      supervisor: "Dr. Farah Naz",
      program: "DPT",
      institute: "IPMR",
      hasPdf: true,
    })
  })

  it("counts each facet without its own filter", async () => {
    const all = await searchLibrary(deps, {})
    const dpt = await searchLibrary(deps, { program: ["DPT"] })
    const count = (r: typeof all, code: string) =>
      r.facets.program.find((f) => f.value === code)?.count
    expect(count(dpt, "MSPT")).toBe(count(all, "MSPT"))
    expect(dpt.total).toBe(count(all, "DPT"))
    expect(dpt.facets.institute.find((f) => f.value === "PIC")?.count).toBe(0)
    expect(
      all.facets.program.find((f) => f.value === "Diploma in Sports Physio")
    ).toMatchObject({ label: "Diploma in Sports Physio", count: 1 })
  })

  it("offers every institute, program and year range, even with no records", async () => {
    await seedInstitute(testDb(), {
      id: "ins_amc",
      code: "AMC",
      stage: "setting_up",
    })
    await seedInstitute(testDb(), {
      id: "ins_req",
      code: "REQ",
      stage: "requested",
    })
    const none = await searchLibrary(deps, { q: "no such words anywhere" })
    expect(none.facets.institute.map((f) => [f.value, f.count])).toEqual(
      expect.arrayContaining([
        ["AMC", 0],
        ["IPMR", 0],
        ["PIC", 0],
      ])
    )
    expect(none.facets.institute.some((f) => f.value === "REQ")).toBe(false)
    expect(none.facets.program.find((f) => f.value === "DPT")?.count).toBe(0)
    expect(none.facets.year.length).toBeGreaterThan(3)
    expect(none.facets.year.every((y) => y.count === 0)).toBe(true)
    expect(none.facets.supervisor.length).toBeGreaterThan(0)
  })

  it("filters by year buckets and PDFs", async () => {
    const all = await searchLibrary(deps, {})
    const older = all.facets.year.find((y) => y.label === "2015 to 2020")!
    const inRange = await searchLibrary(deps, { year: [older.value] })
    expect(inRange.total).toBe(older.count)
    expect(all.facets.year.find((y) => y.label === "Before 2015")?.count).toBe(
      2
    )

    const withPdf = await searchLibrary(deps, { hasPdf: true })
    expect(withPdf.total).toBe(all.facets.hasPdf)
    expect(withPdf.results.every((x) => x.hasPdf)).toBe(true)
  })

  it("sorts by title", async () => {
    const r = await searchLibrary(deps, { sort: "title" })
    expect(r.results[0]!.title).toBe("Ankle sprain in footballers")
    expect(r.results[1]!.title).toBe("Balance training after stroke")
  })

  it("names the members of submitted research, lead first, both supervisors and the institute", async () => {
    const r = await searchLibrary(deps, { q: "balance stroke" })
    expect(r.results[0]).toMatchObject({
      students: "usr_hira, usr_sana",
      supervisor: "usr_farah",
      coSupervisor: "Dr. Omar Siddiqui",
      institute: "IPMR",
      instituteName: "IPMR institute",
    })
  })

  it("finds a misspelt title through the trigram fallback", async () => {
    const stemmed = await searchLibrary(deps, { q: "oswestri" })
    expect(ids(stemmed)).toContain("res_oswestry")

    const typo = await searchLibrary(deps, { q: "oswestrey disability" })
    expect(ids(typo)[0]).toBe("res_oswestry")
    expect(typo.didYouMean).toBe(OSWESTRY)
  })

  it("finds a title from a word still being typed", async () => {
    const r = await searchLibrary(deps, { q: "oswes" })
    expect(ids(r)).toContain("res_oswestry")
    expect(r.didYouMean).toBeNull()
  })
})

describe("suggestLibrary", () => {
  it("suggests library titles for a partly typed query, best match first", async () => {
    const s = await suggestLibrary(deps, { q: "oswes" })
    expect(s[0]).toMatchObject({ id: "res_oswestry", title: OSWESTRY })
    expect(s.map((x) => x.id)).not.toContain("res_hidden")
    expect(s.length).toBeLessThanOrEqual(6)
  })

  it("suggests nothing for input with no letters or digits", async () => {
    expect(await suggestLibrary(deps, { q: "&!" })).toEqual([])
  })
})

describe("record lookups", () => {
  it("opens approved research by its Research ID", async () => {
    const r = await researchRecord(deps, null, "IPMR-DPT-2025-001")
    expect(r).toMatchObject({
      title: "Balance training after stroke",
      authors: ["usr_hira", "usr_sana"],
      leadAuthor: "usr_hira",
      supervisor: { name: "usr_farah", designation: "Assistant Professor" },
      coSupervisor: {
        name: "Dr. Omar Siddiqui",
        designation: "Professor, Aga Khan University",
      },
      institute: { code: "IPMR", city: "Peshawar" },
      program: "Doctor of Physical Therapy",
      pdf: { available: false, canDownload: false, sizeBytes: null },
    })
    expect(r.citation).toBe(
      "usr_hira, usr_sana. Balance training after stroke [DPT thesis]. Peshawar: Khyber Medical University; 2025."
    )
  })

  it("opens any library record that has a Research ID by that ID", async () => {
    await testDb()
      .update(research)
      .set({ researchCode: "IPMR-DPT-2018-004" })
      .where(eq(research.id, "res_neck"))
    const r = await researchRecord(deps, null, "IPMR-DPT-2018-004")
    expect(r.id).toBe("res_neck")
  })

  it("never opens a draft", async () => {
    await expect(
      researchRecord(deps, null, "IPMR-DPT-2025-002")
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("opens an archive record with its PDF size, downloadable when signed in", async () => {
    const student = viewerFor("usr_sana", [
      { role: "student", instituteId: "ins_pic" },
    ])
    const r = await archiveRecord(deps, student, "res_oswestry")
    expect(r).toMatchObject({
      researchCode: null,
      authors: ["Hira Shah"],
      supervisor: { name: "Dr. Farah Naz", designation: null },
      pdf: { available: true, canDownload: true, sizeBytes: 3_100_000 },
    })
    await expect(archiveRecord(deps, null, "res_hidden")).rejects.toMatchObject(
      { code: "NOT_FOUND" }
    )
  })
})
