import { sql } from "drizzle-orm"
import { afterAll, describe, expect, it } from "vitest"
import { closeTestDb, testDb } from "@/server/db/test-db.server"

afterAll(closeTestDb)

describe("extensions", () => {
  it("has pg_trgm, unaccent and vector installed", async () => {
    const rows = await testDb().execute<{ extname: string }>(
      sql`select extname from pg_extension where extname in ('pg_trgm','unaccent','vector') order by extname`
    )
    expect(rows.rows.map((r) => r.extname)).toEqual([
      "pg_trgm",
      "unaccent",
      "vector",
    ])
  })
  it("has an immutable unaccent wrapper usable in indexes", async () => {
    const rows = await testDb().execute<{ v: string }>(
      sql`select f_unaccent('Ñandú café') as v`
    )
    expect(rows.rows[0]?.v).toBe("Nandu cafe")
  })
})
