import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  myDirectoryProfile,
  needsTags,
  saveDirectoryProfile,
  searchTagCatalogue,
} from "@/server/services/tags.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedInstituteAdmin,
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
      interestIds: ["tag_stroke"],
      skillIds: ["tag_spss"],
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
    const save = (interestIds: Array<string>) =>
      saveDirectoryProfile(deps, student, {
        interestIds,
        skillIds: ["tag_spss"],
        listed: true,
      })
    await save(["tag_stroke"])
    await save(["tag_stroke_rehab"])
    const p = await myDirectoryProfile(deps, student)
    expect(p.interests.map((t) => t.id)).toEqual(["tag_stroke_rehab"])
  })
  it("refuses a retired tag, a tag of the wrong kind or an unknown id", async () => {
    const { deps } = testDeps()
    for (const interestIds of [["tag_old"], ["tag_spss"], ["tag_nope"]])
      await expect(
        saveDirectoryProfile(deps, student, {
          interestIds,
          skillIds: ["tag_spss"],
          listed: true,
        })
      ).rejects.toMatchObject({ code: "VALIDATION" })
  })
  it("keeps a retired tag the person already has and shows it as retired", async () => {
    const { deps } = testDeps()
    await tagPerson(testDb(), "u_amna", ["tag_old", "tag_spss"])
    const p = await myDirectoryProfile(deps, student)
    expect(p.interests).toEqual([
      { id: "tag_old", name: "Old Topic", retired: true },
    ])
    // Saving again with the retired tag still on is allowed: it was already theirs.
    await saveDirectoryProfile(deps, student, {
      interestIds: ["tag_old"],
      skillIds: ["tag_spss"],
      listed: true,
    })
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
