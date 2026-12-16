import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { personTags, profiles, tags } from "@/server/db/schema.server"
import { seedInstitute, seedStudent } from "@/server/__tests__/seed"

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
  await seedInstitute(testDb())
  await seedStudent(testDb(), "u_amna")
})

const tag = (id: string, name: string, kind: "interest" | "skill") => {
  const at = new Date()
  return {
    id,
    kind,
    name,
    source: "kmu" as const,
    createdAt: at,
    updatedAt: at,
  }
}

describe("tags schema", () => {
  it("lists people by default", async () => {
    const [p] = await testDb().select().from(profiles)
    expect(p!.listed).toBe(true)
  })
  it("refuses two tags of one kind with the same name in any case", async () => {
    await testDb()
      .insert(tags)
      .values(tag("tag_a", "Stroke", "interest"))
    await expect(
      testDb()
        .insert(tags)
        .values(tag("tag_b", "stroke", "interest"))
    ).rejects.toThrow()
    await testDb()
      .insert(tags)
      .values(tag("tag_c", "Stroke", "skill"))
  })
  it("links a person to a tag once", async () => {
    await testDb()
      .insert(tags)
      .values(tag("tag_a", "Stroke", "interest"))
    const row = { userId: "u_amna", tagId: "tag_a", createdAt: new Date() }
    await testDb().insert(personTags).values(row)
    await expect(testDb().insert(personTags).values(row)).rejects.toThrow()
  })
})
