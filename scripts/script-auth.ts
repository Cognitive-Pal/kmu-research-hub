import { betterAuthPort } from "@/server/auth/better-auth.server"
import { authEnv } from "@/server/env.server"
import type { Db } from "@/server/db/client.server"

/** Better Auth for command-line scripts, on the script's own database. */
export function scriptAuth(db: Db) {
  const { APP_ORIGIN: origin, BETTER_AUTH_SECRET: secret } = authEnv()
  return { origin, auth: betterAuthPort({ db, secret, origin }) }
}
