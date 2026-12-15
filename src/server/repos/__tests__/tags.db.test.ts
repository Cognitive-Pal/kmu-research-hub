import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { profiles } from "@/server/db/schema.server"
import { tagNamesSql } from "@/server/repos/tags.server"
import {
  seedInstitute,
  seedStudent,
  seedTag,
  tagPerson,
} from "@/server/__tests__/seed"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "person_tags",
    "tags",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedStudent(db, "u_amna")
  await seedStudent(db, "u_bilal")
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_asthma", "Asthma", "interest")
  await seedTag(db, "tag_spss", "SPSS", "skill")
  await tagPerson(db, "u_amna", ["tag_stroke", "tag_asthma", "tag_spss"])
})

describe("tagNamesSql", () => {
  const namesOf = async (userId: string) => {
    const [row] = await testDb()
      .select({
        interests: tagNamesSql(profiles.id, "interest"),
        skills: tagNamesSql(profiles.id, "skill"),
      })
      .from(profiles)
      .where(eq(profiles.id, userId))
    return row
  }
  it("gives one person's tag names of one kind, A to Z", async () => {
    expect(await namesOf("u_amna")).toEqual({
      interests: ["Asthma", "Stroke"],
      skills: ["SPSS"],
    })
  })
  it("is empty for a person without tags, even when others have some", async () => {
    expect(await namesOf("u_bilal")).toEqual({ interests: [], skills: [] })
  })
})
