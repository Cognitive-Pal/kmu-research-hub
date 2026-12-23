/**
 * Adds every institute in docs/kmu-institutes.md that Research Hub does not have yet, in setup
 * and with no admin, and the BS programs the list gives for each institute that it lacks.
 * KMU adds each focal person later from the institute's page.
 * Safe to run again: institutes already there are left alone.
 *   DATABASE_URL=... bun scripts/seed-institutes.ts --actor kmu.admin@example.com [--file docs/kmu-institutes.md]
 * The actor is the KMU admin named in the audit log.
 */
import { readFile } from "node:fs/promises"
import { parseArgs } from "node:util"
import { sql } from "drizzle-orm"
import { parseInstituteList } from "@/domain/institute-list"
import { createDb } from "@/server/db/client.server"
import { profiles } from "@/server/db/schema.server"
import { dbEnv } from "@/server/env.server"
import { seedInstituteList } from "@/server/services/institute-list.server"
import { viewerFor } from "@/server/viewer.server"
import type { AuthPort } from "@/server/auth/auth-port.server"
import type { Ports } from "@/server/ports.server"

const { values } = parseArgs({
  options: {
    actor: { type: "string" },
    file: { type: "string", default: "docs/kmu-institutes.md" },
  },
})
if (!values.actor) throw new Error("Usage: --actor <KMU admin email>")
const list = parseInstituteList(await readFile(values.file, "utf8"))

const { db, pool } = createDb(dbEnv().DATABASE_URL, { max: 1 })
const unused = () => {
  throw new Error("Not available in this script.")
}
const ports: Ports = {
  // No institute gets an admin here, so nothing reaches Supabase Auth.
  auth: new Proxy({}, { get: () => unused }) as AuthPort,
  storage: { put: unused, get: unused, delete: unused, presignGet: unused },
  mailer: { send: unused },
  embedder: { embed: unused },
  jobs: { send: async () => {} },
  turnstile: { verify: unused },
  rateLimit: { limit: unused },
  now: () => new Date(),
}

try {
  const [actor] = await db
    .select({ id: profiles.id, name: profiles.fullName, email: profiles.email })
    .from(profiles)
    .where(sql`lower(${profiles.email}) = ${values.actor.toLowerCase()}`)
  if (!actor) throw new Error(`No account for ${values.actor}.`)
  const { added, kept, programsAdded } = await seedInstituteList(
    { db, ports },
    await viewerFor(db, actor),
    list
  )
  for (const a of added) console.info(`added ${a.code.padEnd(8)} ${a.name}`)
  console.info(
    `${added.length} added, ${kept} already there, ${list.length} listed; ${programsAdded} programs added.`
  )
} finally {
  await pool.end()
}
