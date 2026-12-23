/**
 * Adds the pilot institutes (IPMR, then PIC) with their programs and makes each focal person
 * its admin, with the password from the file, which stays theirs. Hand it over in person; no email is sent.
 * Safe to run again: it adds only what is missing.
 *   bun scripts/seed-pilot.ts --file pilot.json
 * The file follows `scripts/pilot.example.json`; keep the real one out of git. DATABASE_URL
 * picks the database and the auth calls go to Supabase Auth, as in
 * bootstrap-kmu-admin.ts.
 */
import { readFile } from "node:fs/promises"
import { parseArgs } from "node:util"
import { sql } from "drizzle-orm"
import { pilotFile } from "@/domain/pilot"
import { createDb } from "@/server/db/client.server"
import { profiles } from "@/server/db/schema.server"
import { dbEnv } from "@/server/env.server"
import { seedPilot } from "@/server/services/pilot.server"
import { viewerFor } from "@/server/viewer.server"
import { scriptAuth } from "./script-auth"
import type { Ports } from "@/server/ports.server"

const { values } = parseArgs({ options: { file: { type: "string" } } })
if (!values.file) throw new Error("Usage: --file pilot.json")
const pilot = pilotFile.parse(JSON.parse(await readFile(values.file, "utf8")))

const { db, pool } = createDb(dbEnv().DATABASE_URL, { max: 1 })
const { auth, origin } = scriptAuth()
const unused = () => {
  throw new Error("Not available in this script.")
}
const ports: Ports = {
  auth,
  storage: { put: unused, get: unused, delete: unused, presignGet: unused },
  mailer: { send: unused },
  embedder: { embed: unused },
  // No queue here: the cron sends the pending emails.
  jobs: { send: async () => {} },
  turnstile: { verify: unused },
  rateLimit: { limit: unused },
  now: () => new Date(),
}

try {
  const [actor] = await db
    .select({ id: profiles.id, name: profiles.fullName, email: profiles.email })
    .from(profiles)
    .where(sql`lower(${profiles.email}) = ${pilot.actorEmail.toLowerCase()}`)
  if (!actor) throw new Error(`No account for ${pilot.actorEmail}.`)
  const result = await seedPilot(
    { db, ports },
    await viewerFor(db, actor),
    pilot
  )
  for (const r of result)
    console.info(
      `${r.code}: ${r.added ? "added, focal person's account made" : r.adminAdded ? "already there, focal person's account made" : "already there"}; ` +
        `new programs: ${r.newPrograms.join(", ") || "none"}`
    )
} finally {
  await pool.end()
}
