/**
 * Creates a KMU admin with the email and password we choose for them.
 *   bun scripts/bootstrap-kmu-admin.ts --name "Dr. Nadia Rehman" --email nadia@example.com [--another]
 * It asks for the password, so the password stays out of the shell history.
 * DATABASE_URL picks the database (production's session pooler URL), sign-in accounts included.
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

const password = prompt("Password for this admin (8 or more characters):")
if (!password) throw new Error("Enter a password.")

const { db, pool } = createDb(dbEnv().DATABASE_URL, { max: 1 })
const { auth, origin } = scriptAuth(db)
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
  await bootstrapKmuAdmin(
    { db, ports },
    {
      fullName: values.name,
      email: values.email,
      password,
      another: values.another,
    }
  )
  console.info(`
KMU admin created. Give ${values.name} the password you typed, and:
  Sign in at: ${new URL(origin).host}
  Email:      ${values.email.toLowerCase()}
`)
} finally {
  await pool.end()
}
