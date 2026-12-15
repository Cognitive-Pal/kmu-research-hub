import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { tags } from "@/server/db/schema.server"
import { upsertSourceTags } from "@/server/repos/tags.server"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["person_tags", "tags"]))

describe("upsertSourceTags", () => {
  it("inserts once, then renames by source ref without duplicates", async () => {
    const row = {
      kind: "interest" as const,
      name: "Stroke",
      source: "mesh" as const,
      sourceRef: "D020521",
    }
    expect(await upsertSourceTags(testDb(), [row])).toBe(1)
    await upsertSourceTags(testDb(), [{ ...row, name: "Stroke (disease)" }])
    const all = await testDb().select().from(tags)
    expect(all).toHaveLength(1)
    expect(all[0]!.name).toBe("Stroke (disease)")
    expect(all[0]!.id).toMatch(/^tag_/)
  })
  it("skips a row whose name another tag of the kind already uses", async () => {
    const a = {
      kind: "skill" as const,
      name: "SPSS",
      source: "esco" as const,
      sourceRef: "esco:1",
    }
    await upsertSourceTags(testDb(), [
      a,
      { ...a, sourceRef: "esco:2", name: "spss" },
    ])
    expect(await testDb().select().from(tags)).toHaveLength(1)
  })
})
