/**
 * Creates the first KMU admin and prints their sign-in slip once.
 *   bun scripts/bootstrap-kmu-admin.ts --name "Dr. Nadia Rehman" --email nadia@example.com [--another]
 * DATABASE_URL picks the database (the Supabase preview project's for the preview); auth
 * calls go to the Supabase project in SUPABASE_URL with its secret key.
 */
import { parseArgs } from "node:util"
import { createDb } from "@/server/db/client.server"
import { dbEnv } from "@/server/env.server"
import { bootstrapKmuAdmin } from "@/server/services/staff.server"
import { scriptAuth } from "./script-auth"
import type { Ports } from "@/server/ports.server"

const { values } = parseArgs({
  options: {
    name: { type: "string" },
    email: { type: "string" },
    another: { type: "boolean" },
  },
})
if (!values.name || !values.email)
  throw new Error('Usage: --name "Full Name" --email person@example.com')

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
  jobs: { send: unused },
  turnstile: { verify: unused },
  rateLimit: { limit: unused },
  now: () => new Date(),
}

try {
  const r = await bootstrapKmuAdmin(
    { db, ports },
    { fullName: values.name, email: values.email, another: values.another }
  )
  console.info(`
KMU admin created. Give this slip to ${values.name} in person:
  Sign in at:        ${new URL(origin).host}
  Sign-in name:      ${values.email.toLowerCase()}
  One-time password: ${r.password}
  Works once, until ${r.expiresOn}.
`)
} finally {
  await pool.end()
}
