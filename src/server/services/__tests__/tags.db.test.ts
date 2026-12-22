import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog } from "@/server/db/schema.server"
import {
  addTag,
  adminListTags,
  myDirectoryProfile,
  needsTags,
  renameTagAsAdmin,
  retireTag,
  saveDirectoryProfile,
  searchTagCatalogue,
} from "@/server/services/tags.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedInstituteAdmin,
  seedKmuAdmin,
  seedStudent,
  seedSupervisor,
  seedTag,
  tagPerson,
  viewerFor,
} from "@/server/__tests__/seed"

const student = viewerFor("u_amna", [
  { role: "student", instituteId: "ins_ipmr" },
])
const supervisor = viewerFor("u_sara", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])
const admin = viewerFor("u_adm", [
  { role: "institute_admin", instituteId: "ins_ipmr" },
])
const kmu = viewerFor("u_kmu", [{ role: "kmu_admin", instituteId: null }])

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "person_tags",
    "tags",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedStudent(db, "u_amna")
  await seedSupervisor(db, "u_sara")
  await seedInstituteAdmin(db, "u_adm")
  await seedKmuAdmin(db, "u_kmu")
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_stroke_rehab", "Stroke Rehabilitation", "interest")
  await seedTag(db, "tag_old", "Old Topic", "interest", { retired: true })
  await seedTag(db, "tag_spss", "SPSS", "skill")
})

describe("tag catalogue search", () => {
  it("finds live tags of one kind by part of the name", async () => {
    const { deps } = testDeps()
    const found = await searchTagCatalogue(deps, {
      kind: "interest",
      q: "strok",
    })
    expect(found.map((t) => t.id)).toEqual(["tag_stroke", "tag_stroke_rehab"])
    expect(
      await searchTagCatalogue(deps, { kind: "interest", q: "old" })
    ).toEqual([])
    expect(
      await searchTagCatalogue(deps, { kind: "skill", q: "strok" })
    ).toEqual([])
  })
})

describe("directory profile", () => {
  it("saves interests, skills and the switch, then reads them back", async () => {
    const { deps } = testDeps()
    await saveDirectoryProfile(deps, student, {
      interests: ["stroke"],
      skills: ["SPSS"],
      listed: false,
    })
    expect(await myDirectoryProfile(deps, student)).toEqual({
      interests: [{ id: "tag_stroke", name: "Stroke", retired: false }],
      skills: [{ id: "tag_spss", name: "SPSS", retired: false }],
      listed: false,
    })
  })
  it("replaces earlier picks", async () => {
    const { deps } = testDeps()
    const save = (interests: Array<string>) =>
      saveDirectoryProfile(deps, student, {
        interests,
        skills: ["SPSS"],
        listed: true,
      })
    await save(["Stroke"])
    await save(["Stroke Rehabilitation"])
    const p = await myDirectoryProfile(deps, student)
    expect(p.interests.map((t) => t.id)).toEqual(["tag_stroke_rehab"])
  })
  it("adds a typed name to the catalogue once, as a KMU tag of that kind", async () => {
    const { deps } = testDeps()
    const save = (viewer: typeof student, interest: string) =>
      saveDirectoryProfile(deps, viewer, {
        interests: [interest],
        skills: ["Stroke"],
        listed: true,
      })
    await save(student, "Gut Microbiome")
    await save(supervisor, "gut microbiome")
    const [a, b] = await Promise.all([
      myDirectoryProfile(deps, student),
      myDirectoryProfile(deps, supervisor),
    ])
    expect(a.interests).toEqual(b.interests)
    expect(a.interests[0]?.name).toBe("Gut Microbiome")
    // "Stroke" was only an interest, so as a skill it is a new tag.
    expect(a.skills[0]?.id).not.toBe("tag_stroke")
    const list = await adminListTags(deps, kmu, {
      kind: "interest",
      q: "microbiome",
      page: 1,
    })
    expect(list.rows).toMatchObject([{ source: "kmu", people: 2 }])
  })
  it("keeps a retired tag the person already has and shows it as retired", async () => {
    const { deps } = testDeps()
    await tagPerson(testDb(), "u_amna", ["tag_old", "tag_spss"])
    const p = await myDirectoryProfile(deps, student)
    expect(p.interests).toEqual([
      { id: "tag_old", name: "Old Topic", retired: true },
    ])
    await saveDirectoryProfile(deps, student, {
      interests: ["Old Topic"],
      skills: ["SPSS"],
      listed: true,
    })
    expect((await myDirectoryProfile(deps, student)).interests).toEqual(
      p.interests
    )
  })
  it("is only for students and supervisors", async () => {
    const { deps } = testDeps()
    await expect(myDirectoryProfile(deps, admin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})

describe("needsTags", () => {
  it("is true for a finished student or supervisor without both kinds", async () => {
    const { deps } = testDeps()
    expect(await needsTags(deps, student)).toBe(true)
    expect(await needsTags(deps, supervisor)).toBe(true)
    await tagPerson(testDb(), "u_amna", ["tag_stroke", "tag_spss"])
    expect(await needsTags(deps, student)).toBe(false)
  })
  it("is false for a student still registering and for admins", async () => {
    const { deps } = testDeps()
    await seedStudent(testDb(), "u_new", { detailsDone: false })
    const fresh = viewerFor("u_new", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    expect(await needsTags(deps, fresh)).toBe(false)
    expect(await needsTags(deps, admin)).toBe(false)
  })
})

describe("KMU admin catalogue", () => {
  const list = (q: string, page = 1) =>
    adminListTags(testDeps().deps, kmu, { kind: "interest", q, page })

  it("adds a tag and refuses a duplicate name in any case", async () => {
    const { deps } = testDeps()
    await addTag(deps, kmu, { kind: "skill", name: "Kinesio taping" })
    await expect(
      addTag(deps, kmu, { kind: "skill", name: "kinesio TAPING" })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { name: "This skill is already in the list." },
    })
    const found = await searchTagCatalogue(deps, { kind: "skill", q: "kines" })
    expect(found.map((t) => t.name)).toEqual(["Kinesio taping"])
  })

  it("renames and retires, and lists with how many people use each tag", async () => {
    const { deps } = testDeps()
    await tagPerson(testDb(), "u_amna", ["tag_stroke"])
    await renameTagAsAdmin(deps, kmu, {
      id: "tag_stroke",
      name: "Stroke (cerebrovascular)",
    })
    await retireTag(deps, kmu, { id: "tag_stroke", retired: true })
    const r = await list("stroke (")
    expect(r).toMatchObject({
      total: 1,
      rows: [
        {
          id: "tag_stroke",
          name: "Stroke (cerebrovascular)",
          retired: true,
          people: 1,
        },
      ],
    })
  })

  it("refuses to rename a tag to a name already in use", async () => {
    const { deps } = testDeps()
    await expect(
      renameTagAsAdmin(deps, kmu, {
        id: "tag_stroke",
        name: "stroke rehabilitation",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { name: "This interest is already in the list." },
    })
  })

  it("offers a restored tag in the picker again", async () => {
    const { deps } = testDeps()
    await retireTag(deps, kmu, { id: "tag_old", retired: false })
    const found = await searchTagCatalogue(deps, { kind: "interest", q: "old" })
    expect(found.map((t) => t.id)).toEqual(["tag_old"])
  })

  it("lists 50 to a page, A to Z", async () => {
    const { deps } = testDeps()
    for (let i = 1; i <= 51; i++)
      await addTag(deps, kmu, {
        kind: "interest",
        name: `Page test ${String(i).padStart(2, "0")}`,
      })
    const first = await list("page test")
    expect(first.rows).toHaveLength(50)
    expect(first.total).toBe(51)
    const second = await list("page test", 2)
    expect(second.rows.map((r) => r.name)).toEqual(["Page test 51"])
  })

  it("writes every change to the audit log", async () => {
    const { deps } = testDeps()
    await addTag(deps, kmu, { kind: "skill", name: "Dry needling" })
    await renameTagAsAdmin(deps, kmu, { id: "tag_spss", name: "SPSS software" })
    await retireTag(deps, kmu, { id: "tag_spss", retired: true })
    await retireTag(deps, kmu, { id: "tag_spss", retired: false })
    const rows = await testDb()
      .select({ action: auditLog.action, actorId: auditLog.actorId })
      .from(auditLog)
    expect(rows.map((r) => r.action).sort()).toEqual([
      "tag.added",
      "tag.renamed",
      "tag.restored",
      "tag.retired",
    ])
    expect(rows.every((r) => r.actorId === "u_kmu")).toBe(true)
  })

  it("answers NOT_FOUND for an unknown tag", async () => {
    const { deps } = testDeps()
    await expect(
      renameTagAsAdmin(deps, kmu, { id: "tag_nope", name: "Anything" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(
      retireTag(deps, kmu, { id: "tag_nope", retired: true })
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("refuses an institute admin", async () => {
    const { deps } = testDeps()
    const calls = [
      () => adminListTags(deps, admin, { kind: "skill", q: "", page: 1 }),
      () => addTag(deps, admin, { kind: "skill", name: "Anything" }),
      () => renameTagAsAdmin(deps, admin, { id: "tag_spss", name: "Anything" }),
      () => retireTag(deps, admin, { id: "tag_spss", retired: true }),
    ]
    for (const call of calls)
      await expect(call()).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
