import { migrate } from "drizzle-orm/node-postgres/migrator"
import { createDb } from "@/server/db/client.server"
import { dbEnv } from "@/server/env.server"

const test = process.argv.includes("--test")
const url = test ? dbEnv().TEST_DATABASE_URL : dbEnv().DATABASE_URL
if (!url)
  throw new Error(
    test ? "TEST_DATABASE_URL is not set." : "DATABASE_URL is not set."
  )
const { db, pool } = createDb(url, { max: 1 })
await migrate(db, { migrationsFolder: "src/server/db/migrations" })
await pool.end()
console.info(
  `[migrate] ${test ? "test" : "dev"} database is up to date (${new URL(url).host})`
)
