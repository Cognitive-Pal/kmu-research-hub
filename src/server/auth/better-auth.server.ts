import { getRequestHeaders, setCookie } from "@tanstack/react-start/server"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError } from "better-auth/api"
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies"
import { betterAuth } from "better-auth/minimal"
import { newId } from "@/domain/ids"
import { AppError } from "@/lib/app-error"
import {
  authAccounts,
  authSessions,
  authUsers,
  authVerifications,
} from "../db/schema.server"
import type { Db } from "../db/client.server"
import type { AuthPort, SessionUser } from "./auth-port.server"

export type BetterAuthConfig = { db: Db; secret: string; origin: string }

const WRONG = "Email or password is incorrect."
const EXPIRED = "This link has expired. Ask for a new one."
const TAKEN = "An account with this email already exists."
const CREDENTIAL = "credential"

const ID_PREFIX = {
  user: "usr",
  session: "ses",
  account: "acc",
  verification: "ver",
} as const

const toUser = (u: SessionUser): SessionUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
})

/** Better Auth's refusals in our own words. Anything unexpected is rethrown and ends as INTERNAL. */
function translate(error: unknown): never {
  if (error instanceof APIError)
    switch (error.body?.code) {
      case "INVALID_EMAIL_OR_PASSWORD":
      case "INVALID_EMAIL":
      case "INVALID_PASSWORD":
      case "PASSWORD_TOO_LONG":
      case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      case "FAILED_TO_CREATE_SESSION": // a banned user: see the session hook below
        throw new AppError("VALIDATION", WRONG)
      case "USER_ALREADY_EXISTS":
      case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
        throw new AppError("CONFLICT", TAKEN)
      case "INVALID_TOKEN":
        throw new AppError("VALIDATION", EXPIRED)
    }
  throw error
}

function createAuth(
  { db, secret, origin }: BetterAuthConfig,
  onResetToken: (email: string, token: string) => void
) {
  return betterAuth({
    baseURL: origin,
    secret,
    telemetry: { enabled: false },
    logger: { level: "error" },
    database: drizzleAdapter(db, {
      provider: "pg",
      transaction: true,
      schema: {
        user: authUsers,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
      },
    }),
    user: {
      additionalFields: {
        banned: { type: "boolean", input: false, defaultValue: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      // Hands the token to passwordResetToken below: the service queues our own email.
      sendResetPassword: async ({ user, token }) =>
        onResetToken(user.email, token),
    },
    verification: { storeIdentifier: "hashed" },
    advanced: {
      useSecureCookies: origin.startsWith("https:"),
      ipAddress: { disableIpTracking: true },
      database: {
        generateId: ({ model }) => newId(ID_PREFIX[model as "user"]),
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, ctx) => {
            const user = await ctx?.context.internalAdapter.findUserById(
              session.userId
            )
            // Fails closed: no session without a user we could check.
            return user && !(user as { banned?: boolean }).banned
              ? undefined
              : false
          },
        },
      },
    },
  })
}

/**
 * Better Auth on our own Postgres, called in-process. It has no public /api/auth endpoints:
 * everything goes through our server functions, with their rate limits, Turnstile and CSRF check.
 */
export function betterAuthPort(cfg: BetterAuthConfig): AuthPort {
  const resetTokens = new Map<string, string>()
  let instance: ReturnType<typeof createAuth> | undefined
  /** Built on first use: queue and cron runs never need it. */
  const auth = () =>
    (instance ??= createAuth(cfg, (email, token) =>
      resetTokens.set(email, token)
    ))
  const context = () => auth().$context

  /** The session made during this request; its cookie is not in the request headers yet. */
  let issued: string | null = null

  /** Puts Better Auth's cookies on the current response. */
  function sendCookies<T>(r: { headers: Headers; response: T }): T {
    parseSetCookieHeader(r.headers.get("set-cookie") ?? "").forEach(
      (cookie, name) => setCookie(name, cookie.value, toCookieOptions(cookie))
    )
    return r.response
  }

  async function hash(password: string) {
    return (await context()).password.hash(password)
  }

  async function revokeSessions(userId: string) {
    await (await context()).internalAdapter.deleteUserSessions(userId)
  }

  async function setBanned(userId: string, banned: boolean) {
    await (await context()).internalAdapter.updateUser(userId, { banned })
  }

  return {
    async currentUser() {
      const found = sendCookies(
        await auth().api.getSession({
          headers: getRequestHeaders(),
          returnHeaders: true,
        })
      )
      return found && !found.user.banned ? toUser(found.user) : null
    },
    async signIn(email, password) {
      const r = sendCookies(
        await auth()
          .api.signInEmail({
            body: { email, password },
            headers: getRequestHeaders(),
            returnHeaders: true,
          })
          .catch(translate)
      )
      issued = r.token
      return toUser(r.user)
    },
    async signUp(name, email, password) {
      const r = sendCookies(
        await auth()
          .api.signUpEmail({
            body: { name, email, password },
            headers: getRequestHeaders(),
            returnHeaders: true,
          })
          .catch(translate)
      )
      issued = r.token
      return { userId: r.user.id }
    },
    async signOut() {
      if (issued) await (await context()).internalAdapter.deleteSession(issued)
      issued = null
      sendCookies(
        await auth().api.signOut({
          headers: getRequestHeaders(),
          returnHeaders: true,
        })
      )
    },
    async passwordResetToken(rawEmail) {
      const email = rawEmail.toLowerCase()
      await auth().api.requestPasswordReset({ body: { email } })
      const token = resetTokens.get(email) ?? null
      resetTokens.delete(email)
      return token
    },
    async resetPassword(token, newPassword) {
      await auth()
        .api.resetPassword({ body: { token, newPassword } })
        .catch(translate)
    },
    async changeOwnPassword(currentPassword, newPassword) {
      sendCookies(
        await auth()
          .api.changePassword({
            body: { currentPassword, newPassword, revokeOtherSessions: true },
            headers: getRequestHeaders(),
            returnHeaders: true,
          })
          .catch(translate)
      )
    },
    admin: {
      async createUser({ name, email, password }) {
        const { adapter, internalAdapter } = await context()
        if (await internalAdapter.findUserByEmail(email))
          throw new AppError("CONFLICT", TAKEN)
        const passwordHash = await hash(password)
        const now = new Date()
        const stamps = { createdAt: now, updatedAt: now }
        return adapter.transaction(async (tx) => {
          const user = await tx.create<Record<string, unknown>, SessionUser>({
            model: "user",
            data: {
              name,
              email: email.toLowerCase(),
              emailVerified: false,
              ...stamps,
            },
          })
          await tx.create({
            model: "account",
            data: {
              userId: user.id,
              providerId: CREDENTIAL,
              accountId: user.id,
              password: passwordHash,
              ...stamps,
            },
          })
          return { userId: user.id }
        })
      },
      async findUserId(email) {
        const { internalAdapter } = await context()
        return (await internalAdapter.findUserByEmail(email))?.user.id ?? null
      },
      async setUserPassword(userId, newPassword) {
        const { internalAdapter } = await context()
        const password = await hash(newPassword)
        // Accounts carried over from Supabase Auth have no password until one is set here.
        if (await internalAdapter.findCredentialAccount(userId))
          await internalAdapter.updatePassword(userId, password)
        else
          await internalAdapter.linkAccount({
            userId,
            providerId: CREDENTIAL,
            accountId: userId,
            password,
          })
      },
      async updateUser(userId, { name, email }) {
        const { internalAdapter } = await context()
        const holder = await internalAdapter.findUserByEmail(email)
        if (holder && holder.user.id !== userId)
          throw new AppError("CONFLICT", TAKEN)
        await internalAdapter.updateUser(userId, { name, email })
      },
      async banUser(userId) {
        // Banned first, so no new session can start while the old ones end.
        await setBanned(userId, true)
        await revokeSessions(userId)
      },
      async unbanUser(userId) {
        await setBanned(userId, false)
      },
      revokeSessions,
    },
  }
}
