import { z } from "zod"

const pg = z.url({ protocol: /^postgres(ql)?$/ })
const schema = z.object({
  DATABASE_URL: pg,
  TEST_DATABASE_URL: pg.optional(),
  APP_ORIGIN: z.url(),
  NEON_AUTH_BASE_URL: z.url(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32),
  AUTH_SERVICE_EMAIL: z.email(),
  AUTH_SERVICE_PASSWORD: z.string().min(24),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_ENDPOINT_URL_S3: z.url(),
  AWS_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  MAIL_FROM: z.string().min(3),
  TOKEN_PEPPER: z.string().min(40),
})
export type ServerEnv = z.infer<typeof schema>

/** Only the database settings: what scripts and DB tests need. */
const dbSchema = schema.pick({ DATABASE_URL: true, TEST_DATABASE_URL: true })

function loadDotEnv() {
  try {
    process.loadEnvFile()
  } catch {
    /* No .env file (Workers, CI): validation reports what is missing. */
  }
}

let full: ServerEnv | undefined
let db: z.infer<typeof dbSchema> | undefined

export function serverEnv(): ServerEnv {
  if (full) return full
  if (!process.env.NEON_AUTH_BASE_URL) loadDotEnv()
  const r = schema.safeParse(process.env)
  if (!r.success)
    throw new Error(
      `Invalid server environment: ${r.error.issues.map((i) => i.path.join(".")).join(", ")}`
    )
  return (full = r.data)
}

export function dbEnv() {
  if (db) return db
  if (!process.env.DATABASE_URL) loadDotEnv()
  return (db = dbSchema.parse(process.env))
}
