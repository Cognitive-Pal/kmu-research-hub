import { z } from "zod"

const pg = z.url({ protocol: /^postgres(ql)?$/ })
const schema = z.object({
  DATABASE_URL: pg,
  TEST_DATABASE_URL: pg.optional(),
  APP_ORIGIN: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_ENDPOINT_URL_S3: z.url(),
  AWS_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  RESEND_API_KEY: z.string().min(1).optional(),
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

/** What services need for links and token hashes; DB tests set these two and nothing else. */
const appSchema = schema.pick({ APP_ORIGIN: true, TOKEN_PEPPER: true })

/** The Supabase Auth settings: what command-line scripts need to make accounts. */
const authSchema = schema.pick({
  APP_ORIGIN: true,
  SUPABASE_URL: true,
  SUPABASE_PUBLISHABLE_KEY: true,
  SUPABASE_SECRET_KEY: true,
})

let full: ServerEnv | undefined
let db: z.infer<typeof dbSchema> | undefined
let app: z.infer<typeof appSchema> | undefined

export function serverEnv(): ServerEnv {
  if (full) return full
  if (!process.env.SUPABASE_SECRET_KEY) loadDotEnv()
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

export function appEnv() {
  if (app) return app
  if (!process.env.TOKEN_PEPPER) loadDotEnv()
  return (app = appSchema.parse(process.env))
}

export function authEnv() {
  if (!process.env.SUPABASE_SECRET_KEY) loadDotEnv()
  return authSchema.parse(process.env)
}
