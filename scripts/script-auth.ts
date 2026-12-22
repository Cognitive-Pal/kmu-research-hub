import { supabaseAuth } from "@/server/auth/supabase-auth.server"
import { authEnv } from "@/server/env.server"

/** Supabase Auth for command-line scripts. */
export function scriptAuth() {
  const env = authEnv()
  return {
    origin: env.APP_ORIGIN,
    auth: supabaseAuth({
      url: env.SUPABASE_URL,
      publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
      secretKey: env.SUPABASE_SECRET_KEY,
      origin: env.APP_ORIGIN,
    }),
  }
}
