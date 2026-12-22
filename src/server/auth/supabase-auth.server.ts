import { createServerClient, parseCookieHeader } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { getRequestHeader, setCookie } from "@tanstack/react-start/server"
import { AppError } from "@/lib/app-error"
import type { AuthError, User } from "@supabase/supabase-js"
import type { AuthPort, SessionUser } from "./auth-port.server"

export type SupabaseAuthConfig = {
  url: string
  publishableKey: string
  secretKey: string
  origin: string
}

const WRONG = "Email or password is incorrect."
const EXPIRED = "This link has expired. Ask for a new one."
/** Supabase has no "ban forever"; a hundred years will do. */
const FOREVER = "876000h"

const noSession = { persistSession: false, autoRefreshToken: false }

const toUser = (u: User): SessionUser => ({
  id: u.id,
  name: (u.user_metadata.name as string | undefined) || (u.email ?? ""),
  email: u.email ?? "",
})

function fail(error: AuthError | null, fallback: string) {
  if (!error) return
  if (error.code === "invalid_credentials" || error.code === "user_banned")
    throw new AppError("VALIDATION", WRONG)
  if (error.code === "email_exists" || error.code === "user_already_exists")
    throw new AppError("CONFLICT", "An account with this email already exists.")
  if (error.status === 429)
    throw new AppError("RATE_LIMITED", "Too many tries. Wait a minute.")
  throw new AppError("INTERNAL", fallback)
}

export function supabaseAuth(cfg: SupabaseAuthConfig): AuthPort {
  /** Acts as the visitor: the session cookies come from, and go back to, the current request. */
  const visitor = () =>
    createServerClient(cfg.url, cfg.publishableKey, {
      cookieOptions: {
        httpOnly: true,
        sameSite: "lax",
        secure: cfg.origin.startsWith("https:"),
      },
      cookies: {
        getAll: () => parseCookieHeader(getRequestHeader("cookie") ?? ""),
        setAll: (cookies) =>
          cookies.forEach(({ name, value, options }) =>
            setCookie(name, value, options)
          ),
      },
    })
  /** A session that lives only for this call, for checks that must not touch the visitor's cookies. */
  const scratch = () =>
    createClient(cfg.url, cfg.publishableKey, { auth: noSession })
  const admin = createClient(cfg.url, cfg.secretKey, { auth: noSession }).auth
    .admin

  async function createUser(name: string, email: string, password: string) {
    const { data, error } = await admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    })
    fail(error, "We could not create the account. Try again.")
    return { userId: data.user!.id }
  }

  async function signIn(email: string, password: string) {
    const { data, error } = await visitor().auth.signInWithPassword({
      email,
      password,
    })
    fail(error, "Sign-in failed. Try again.")
    return toUser(data.user!)
  }

  /** Ends every session of a user, so each of their devices is signed out. */
  async function endSessions(accessToken: string) {
    const { error } = await admin.signOut(accessToken, "global")
    fail(error, "The account change did not go through.")
  }

  /**
   * Supabase's admin API signs out only by access token, so we make a one-off session for
   * the user (a magic link that is never sent) and sign out everywhere with it. A banned
   * user holds no session: banUser ends them first, and a banned user cannot sign in.
   */
  async function endSessionsOf(userId: string) {
    const found = await admin.getUserById(userId)
    fail(found.error, "The account change did not go through.")
    const user = found.data.user!
    if (user.banned_until && new Date(user.banned_until) > new Date()) return
    const link = await admin.generateLink({
      type: "magiclink",
      email: user.email!,
    })
    fail(link.error, "The account change did not go through.")
    const { data, error } = await scratch().auth.verifyOtp({
      type: "email",
      token_hash: link.data.properties!.hashed_token,
    })
    fail(error, "The account change did not go through.")
    await endSessions(data.session!.access_token)
  }

  async function update(userId: string, attributes: object) {
    const { error } = await admin.updateUserById(userId, attributes)
    fail(error, "The account change did not go through.")
  }

  return {
    async currentUser() {
      const { data } = await visitor().auth.getUser()
      return data.user ? toUser(data.user) : null
    },
    signIn,
    async signUp(name, email, password) {
      // Made through the admin API so Supabase sends no confirmation email (spec D12).
      const { userId } = await createUser(name, email, password)
      await signIn(email, password)
      return { userId }
    },
    async signOut() {
      await visitor().auth.signOut({ scope: "local" })
    },
    async passwordResetToken(email) {
      // generateLink sends no email: we send our own, so Supabase needs no SMTP or templates.
      const { data, error } = await admin.generateLink({
        type: "recovery",
        email,
      })
      if (error?.code === "user_not_found") return null
      fail(error, "We could not start a password reset. Try again.")
      return data.properties!.hashed_token
    },
    async resetPassword(token, newPassword) {
      const { data, error } = await scratch().auth.verifyOtp({
        type: "recovery",
        token_hash: token,
      })
      if (error || !data.user || !data.session)
        throw new AppError("VALIDATION", EXPIRED)
      await update(data.user.id, { password: newPassword })
      await endSessions(data.session.access_token)
    },
    async changeOwnPassword(currentPassword, newPassword) {
      const client = visitor()
      const { data } = await client.auth.getUser()
      if (!data.user?.email) throw new AppError("UNAUTHENTICATED", WRONG)
      const check = scratch()
      const { error } = await check.auth.signInWithPassword({
        email: data.user.email,
        password: currentPassword,
      })
      fail(error, "Password not changed. Try again.")
      await check.auth.signOut({ scope: "local" })
      await update(data.user.id, { password: newPassword })
      await client.auth.signOut({ scope: "others" })
    },
    admin: {
      createUser: ({ name, email, password }) =>
        createUser(name, email, password),
      async findUserId(email) {
        // The SDK's listUsers has no filter; the REST endpoint matches part of the email.
        const url = new URL("/auth/v1/admin/users", cfg.url)
        url.searchParams.set("filter", email)
        const res = await fetch(url, {
          headers: {
            apikey: cfg.secretKey,
            authorization: `Bearer ${cfg.secretKey}`,
          },
        })
        if (!res.ok)
          throw new AppError(
            "INTERNAL",
            "The account service is not available."
          )
        const { users } = await res.json<{
          users: Array<{ id: string; email?: string }>
        }>()
        const wanted = email.toLowerCase()
        return users.find((u) => u.email?.toLowerCase() === wanted)?.id ?? null
      },
      async setUserPassword(userId, newPassword) {
        await update(userId, { password: newPassword })
      },
      async updateUser(userId, { name, email }) {
        await update(userId, {
          email,
          email_confirm: true,
          user_metadata: { name },
        })
      },
      async banUser(userId) {
        // The reason is kept in our audit log, which is where admins read it.
        await endSessionsOf(userId)
        await update(userId, { ban_duration: FOREVER })
      },
      async unbanUser(userId) {
        await update(userId, { ban_duration: "none" })
      },
      revokeSessions: endSessionsOf,
    },
  }
}
