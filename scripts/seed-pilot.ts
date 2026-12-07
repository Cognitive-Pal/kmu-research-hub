/**
 * Adds the pilot institutes (IPMR, then PIC) with their programs and invites each focal person.
 * Safe to run again: it adds only what is missing.
 *   bun scripts/seed-pilot.ts --file pilot.json
 * The file follows `scripts/pilot.example.json`; keep the real one out of git. DATABASE_URL
 * picks the database and the auth calls go through the service account, as in
 * bootstrap-kmu-admin.ts. The invitation emails leave from the outbox within a few minutes,
 * when the Worker's cron drains it.
 */
import { readFile } from "node:fs/promises"
import { parseArgs } from "node:util"
import { sql } from "drizzle-orm"
import { pilotFile } from "@/domain/pilot"
import { neonAuth } from "@/server/auth/neon-auth.server"
import { createDb } from "@/server/db/client.server"
import { profiles } from "@/server/db/schema.server"
import { authEnv, dbEnv } from "@/server/env.server"
import { seedPilot } from "@/server/services/pilot.server"
import { viewerFor } from "@/server/viewer.server"
import type { Ports } from "@/server/ports.server"

const { values } = parseArgs({ options: { file: { type: "string" } } })
if (!values.file) throw new Error("Usage: --file pilot.json")
const pilot = pilotFile.parse(JSON.parse(await readFile(values.file, "utf8")))

const env = authEnv()
const unused = () => {
  throw new Error("Not available in this script.")
}
const ports: Ports = {
  auth: neonAuth({
    baseUrl: env.NEON_AUTH_BASE_URL,
    cookieSecret: env.NEON_AUTH_COOKIE_SECRET,
    origin: env.APP_ORIGIN,
    serviceEmail: env.AUTH_SERVICE_EMAIL,
    servicePassword: env.AUTH_SERVICE_PASSWORD,
  }),
  storage: { put: unused, get: unused, delete: unused, presignGet: unused },
  mailer: { send: unused },
  embedder: { embed: unused },
  // No queue here: the cron sends the pending emails.
  jobs: { send: async () => {} },
  turnstile: { verify: unused },
  rateLimit: { limit: unused },
  now: () => new Date(),
}

const { db, pool } = createDb(dbEnv().DATABASE_URL, { max: 1 })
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
      `${r.code}: ${r.added ? "added, focal person invited" : "already there"}; ` +
        `new programs: ${r.newPrograms.join(", ") || "none"}`
    )
} finally {
  await pool.end()
}
