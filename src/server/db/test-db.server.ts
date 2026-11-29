import { sql } from "drizzle-orm"
import { dbEnv } from "../env.server"
import { createDb } from "./client.server"
import type { Db, DbHandle } from "./client.server"

let handle: DbHandle | undefined

export function testDb(): Db {
  const url = dbEnv().TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required for db tests.")
  handle ??= createDb(url, { max: 6, statementTimeoutMs: 10_000 })
  return handle.db
}

/** TRUNCATE bypasses the append-only triggers by design. Pass every table the test file touches. */
export async function resetTestDb(tables: Array<string>): Promise<void> {
  if (!tables.length) return
  await testDb().execute(
    sql.raw(
      `TRUNCATE ${tables.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`
    )
  )
}

export async function closeTestDb(): Promise<void> {
  await handle?.pool.end()
  handle = undefined
}
