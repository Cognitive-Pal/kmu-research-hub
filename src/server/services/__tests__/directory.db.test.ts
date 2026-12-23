import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { profiles, supervisors, tags } from "@/server/db/schema.server"
import { searchDirectory } from "@/server/services/directory.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  seedTag,
  tagPerson,
} from "@/server/__tests__/seed"
import type { PeopleQuery } from "@/domain/directory"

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
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedInstitute(db, { id: "ins_new", code: "NEW", stage: "setting_up" })
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_asthma", "Asthma", "interest")
  await seedTag(db, "tag_spss", "SPSS", "skill")
  await seedTag(db, "tag_pcr", "PCR", "skill")
  for (const [id, tagIds] of [
    ["u_amna", ["tag_stroke", "tag_spss"]],
    ["u_bilal", ["tag_stroke", "tag_pcr"]],
    ["u_cara", ["tag_asthma", "tag_spss"]],
  ] as const) {
    await seedStudent(db, id)
    await tagPerson(db, id, [...tagIds])
  }
  await seedSupervisor(db, "u_sara")
  await tagPerson(db, "u_sara", ["tag_stroke", "tag_spss"])
})

const search = (q: PeopleQuery) => searchDirectory(testDeps().deps, q)
const ids = async (q: PeopleQuery) => (await search(q)).people.map((p) => p.id)

describe("searchDirectory", () => {
  it("lists students on the students tab and supervisors on the other", async () => {
    expect(await ids({ tab: "students" })).toEqual([
      "u_amna",
      "u_bilal",
      "u_cara",
    ])
    expect(await ids({ tab: "supervisors" })).toEqual(["u_sara"])
  })

  it("shows the public card fields", async () => {
    const [amna] = (await search({ tab: "students" })).people
    expect(amna).toEqual({
      id: "u_amna",
      name: "u_amna",
      institute: "IPMR institute",
      line: "Doctor of Physical Therapy · Semester 9",
      interests: ["Stroke"],
      skills: ["SPSS"],
    })
    const [sara] = (await search({ tab: "supervisors" })).people
    expect(sara!.line).toBe("Assistant Professor")
  })

  it("needs every chosen tag", async () => {
    const r = await search({
      tab: "students",
      interest: ["tag_stroke"],
      skill: ["tag_spss"],
    })
    expect(r.people.map((p) => p.id)).toEqual(["u_amna"])
    expect(r.total).toBe(1)
  })

  it("searches names, taking % and _ literally", async () => {
    expect(await ids({ tab: "students", q: "BIL" })).toEqual(["u_bilal"])
    expect(await ids({ tab: "students", q: "%" })).toEqual([])
  })

  it("leaves out unlisted, untagged, unfinished and not-live people", async () => {
    const db = testDb()
    await db
      .update(profiles)
      .set({ listed: false })
      .where(eq(profiles.id, "u_amna"))
    await seedStudent(db, "u_notags")
    await seedStudent(db, "u_draft", { detailsDone: false })
    await tagPerson(db, "u_draft", ["tag_stroke", "tag_spss"])
    await seedStudent(db, "u_new", { instituteId: "ins_new" })
    await tagPerson(db, "u_new", ["tag_stroke", "tag_spss"])
    expect(await ids({ tab: "students" })).toEqual(["u_bilal", "u_cara"])
  })

  it("leaves out deactivated and unfinished supervisors", async () => {
    const set = (values: Partial<typeof supervisors.$inferInsert>) =>
      testDb()
        .update(supervisors)
        .set(values)
        .where(eq(supervisors.userId, "u_sara"))
    await set({ deactivatedAt: new Date() })
    expect(await ids({ tab: "supervisors" })).toEqual([])
    await set({ deactivatedAt: null, profileCompletedAt: null })
    expect(await ids({ tab: "supervisors" })).toEqual([])
  })

  it("never sends an email address, mobile or student numbers", async () => {
    const text = JSON.stringify(await search({ tab: "students" }))
    expect(text).not.toContain("@example.com")
    expect(text).not.toContain("ENR-")
    expect(text).not.toContain("KMU/")
  })

  it("counts facets over the matching people", async () => {
    const r = await search({ tab: "students", interest: ["tag_stroke"] })
    expect(r.facets.skill).toEqual([
      { value: "tag_pcr", label: "PCR", count: 1 },
      { value: "tag_spss", label: "SPSS", count: 1 },
    ])
  })

  it("keeps offering other institutes while one is chosen", async () => {
    const db = testDb()
    await seedInstitute(db, { id: "ins_pic", code: "PIC" })
    await seedStudent(db, "u_dua", { instituteId: "ins_pic" })
    await tagPerson(db, "u_dua", ["tag_stroke", "tag_spss"])
    const r = await search({ tab: "students", institute: ["PIC"] })
    expect(r.people.map((p) => p.id)).toEqual(["u_dua"])
    expect(r.facets.institute).toEqual([
      { value: "IPMR", label: "IPMR institute", count: 3 },
      { value: "PIC", label: "PIC institute", count: 1 },
      { value: "NEW", label: "NEW institute", count: 0 },
    ])
  })

  it("offers every open institute as a filter, even with nobody listed", async () => {
    const r = await search({ tab: "supervisors", q: "nobody by this name" })
    expect(r.facets.institute.map((f) => [f.value, f.count])).toEqual([
      ["IPMR", 0],
      ["NEW", 0],
    ])
  })

  it("does not offer a retired tag as a filter, but names it when chosen", async () => {
    await testDb()
      .update(tags)
      .set({ retiredAt: new Date() })
      .where(eq(tags.id, "tag_stroke"))
    const r = await search({ tab: "students", interest: ["tag_stroke"] })
    expect(r.people).toHaveLength(2)
    expect(r.facets.interest).toEqual([])
    expect(r.chosenTags).toEqual([{ id: "tag_stroke", name: "Stroke" }])
  })

  it("pages by 20 and still counts everyone past the last page", async () => {
    const db = testDb()
    for (let i = 10; i < 30; i++) {
      await seedStudent(db, `v_${i}`)
      await tagPerson(db, `v_${i}`, ["tag_asthma", "tag_pcr"])
    }
    const second = await search({ tab: "students", page: 2 })
    expect(second.people.map((p) => p.id)).toEqual(["v_27", "v_28", "v_29"])
    expect(second.total).toBe(23)
    const beyond = await search({ tab: "students", page: 9 })
    expect(beyond.people).toEqual([])
    expect(beyond.total).toBe(23)
  })
})
