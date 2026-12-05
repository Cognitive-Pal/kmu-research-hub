import { sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { seedInstitute } from "@/server/__tests__/seed"
import { research } from "@/server/db/schema.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb(["research", "programs", "institutes"])
  await seedInstitute(testDb())
})

const TITLE = "Reliability of the Urdu version of the Oswestry Disability Index"

const row = (
  id: string,
  extra: Partial<typeof research.$inferInsert> = {}
): typeof research.$inferInsert => ({
  id,
  source: "archive",
  instituteId: "ins_ipmr",
  title: TITLE,
  titleNorm: "reliability urdu version oswestry disability index",
  stage: "completed",
  year: 2019,
  version: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...extra,
})

describe("library search index", () => {
  it("finds a record by its words and keeps drafts out of the library", async () => {
    await testDb()
      .insert(research)
      .values([
        row("res_archive"),
        row("res_draft", { source: "submitted", stage: "draft" }),
        row("res_hidden", { hidden: true }),
      ])

    const rows = await testDb().execute<{ id: string }>(
      sql`select id from research
          where search_tsv @@ websearch_to_tsquery('english', 'oswestry urdu')
            and (stage in ('title_approved', 'completed') or source = 'archive')
            and not hidden
          order by id`
    )
    expect(rows.rows.map((r) => r.id)).toEqual(["res_archive"])
  })

  it("weights keywords and abstract into the search column", async () => {
    await testDb()
      .insert(research)
      .values(
        row("res_kw", {
          title: "Neck pain in bankers",
          titleNorm: "neck pain bankers",
          keywords: ["ergonomics"],
          abstract: "A cross-sectional survey in Peshawar.",
        })
      )
    const rows = await testDb().execute<{ id: string }>(
      sql`select id from research
          where search_tsv @@ websearch_to_tsquery('english', 'ergonomics peshawar')`
    )
    expect(rows.rows.map((r) => r.id)).toEqual(["res_kw"])
  })
})
