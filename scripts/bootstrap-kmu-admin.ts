/**
 * Creates the first KMU admin and prints their sign-in slip once.
 *   bun scripts/bootstrap-kmu-admin.ts --name "Dr. Nadia Rehman" --email nadia@example.com [--another]
 * DATABASE_URL picks the database (the Neon dev branch for the preview); auth calls go
 * through the service account in NEON_AUTH_BASE_URL.
 */
import { parseArgs } from "node:util"
import { neonAuth } from "@/server/auth/neon-auth.server"
import { createDb } from "@/server/db/client.server"
import { authEnv, dbEnv } from "@/server/env.server"
import { bootstrapKmuAdmin } from "@/server/services/staff.server"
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
  jobs: { send: unused },
  turnstile: { verify: unused },
  rateLimit: { limit: unused },
  now: () => new Date(),
}

const { db, pool } = createDb(dbEnv().DATABASE_URL, { max: 1 })
try {
  const r = await bootstrapKmuAdmin(
    { db, ports },
    { fullName: values.name, email: values.email, another: values.another }
  )
  console.info(`
KMU admin created. Give this slip to ${values.name} in person:
  Sign in at:        ${new URL(env.APP_ORIGIN).host}
  Sign-in name:      ${values.email.toLowerCase()}
  One-time password: ${r.password}
  Works once, until ${r.expiresOn}.
`)
} finally {
  await pool.end()
}
