import { createAuthServer, extractNeonAuthCookies } from "@neon/auth/server"
import {
  getRequest,
  getRequestHeader,
  setCookie,
} from "@tanstack/react-start/server"
import { AppError } from "@/lib/app-error"
import type { NeonAuthServer, RequestContext } from "@neon/auth/server"
import type { AuthPort, SessionUser } from "./auth-port.server"

export type NeonAuthConfig = {
  baseUrl: string
  cookieSecret: string
  origin: string
  serviceEmail: string
  servicePassword: string
}

type ApiError = { message?: string; status?: number } | null | undefined
type ApiResult<T> = { data: T | null; error: ApiError }

/** The admin plugin endpoints we call. The SDK exposes `admin` but leaves it untyped. */
type AdminApi = {
  createUser: (input: {
    name: string
    email: string
    password: string
    role: "user"
  }) => Promise<ApiResult<{ user: { id: string } }>>
  listUsers: (input: {
    query: {
      searchField: "email"
      searchOperator: "contains"
      searchValue: string
      limit: number
    }
  }) => Promise<ApiResult<{ users: Array<{ id: string; email: string }> }>>
  setUserPassword: (input: {
    userId: string
    newPassword: string
  }) => Promise<ApiResult<unknown>>
  banUser: (input: {
    userId: string
    banReason: string
  }) => Promise<ApiResult<unknown>>
  unbanUser: (input: { userId: string }) => Promise<ApiResult<unknown>>
  revokeUserSessions: (input: { userId: string }) => Promise<ApiResult<unknown>>
}

const server = (
  cfg: NeonAuthConfig,
  context: () => RequestContext
): NeonAuthServer =>
  createAuthServer({
    baseUrl: cfg.baseUrl,
    cookieSecret: cfg.cookieSecret,
    sameSite: "lax",
    context,
  })

/** Acts as the visitor: cookies come from, and go back to, the current request. */
const requestAuth = (cfg: NeonAuthConfig) =>
  server(cfg, () => ({
    getCookies: () => extractNeonAuthCookies(getRequestHeader("cookie") ?? ""),
    setCookie: (name, value, options) => setCookie(name, value, options),
    getHeader: (name) => getRequestHeader(name) ?? null,
    getOrigin: () =>
      getRequestHeader("origin") ?? new URL(getRequest().url).origin,
    getFramework: () => "tanstack-start",
  }))

/** Acts as the service account, with its own cookie jar instead of the visitor's. */
const serviceAuth = (cfg: NeonAuthConfig, jar: Map<string, string>) =>
  server(cfg, () => ({
    getCookies: () => [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
    setCookie: (name, value, options) => {
      if (options.maxAge === 0 || !value) jar.delete(name)
      else jar.set(name, value)
    },
    getHeader: () => null,
    getOrigin: () => cfg.origin,
    getFramework: () => "tanstack-start",
  }))

/** The service account's session, kept for the isolate's lifetime and renewed on 401. */
let serviceJar: Map<string, string> | undefined

function fail(error: ApiError, fallback: string) {
  if (!error) return
  if (error.status === 401 || error.status === 403)
    throw new AppError("VALIDATION", "Email or password is incorrect.")
  if (error.status === 409 || error.status === 422)
    throw new AppError("CONFLICT", error.message ?? fallback)
  throw new AppError("INTERNAL", fallback)
}

export function neonAuth(cfg: NeonAuthConfig): AuthPort {
  const req = () => requestAuth(cfg)
  const unavailable = () =>
    new AppError("INTERNAL", "The account service is not available.")

  async function asService<T>(
    call: (admin: AdminApi) => Promise<ApiResult<T>>
  ): Promise<T> {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!serviceJar) {
        const jar = new Map<string, string>()
        const { error } = await serviceAuth(cfg, jar).signIn.email({
          email: cfg.serviceEmail,
          password: cfg.servicePassword,
        })
        if (error) throw unavailable()
        serviceJar = jar
      }
      const { data, error } = await call(
        serviceAuth(cfg, serviceJar).admin as AdminApi
      )
      if (error?.status === 401 && attempt === 0) {
        serviceJar = undefined
        continue
      }
      fail(error, "The account change did not go through.")
      return data as T
    }
    throw unavailable()
  }

  return {
    async currentUser(): Promise<SessionUser | null> {
      const { data } = await req().getSession()
      const u = data?.user
      return u ? { id: u.id, name: u.name || u.email, email: u.email } : null
    },
    async signIn(email, password) {
      const { data, error } = await req().signIn.email({ email, password })
      fail(error, "Sign-in failed. Try again.")
      if (!data) throw new AppError("INTERNAL", "Sign-in failed. Try again.")
      const u = data.user
      return { id: u.id, name: u.name || u.email, email: u.email }
    },
    async signUp(name, email, password) {
      const { data, error } = await req().signUp.email({
        name,
        email,
        password,
      })
      fail(error, "We could not create the account. Try again.")
      if (!data)
        throw new AppError(
          "INTERNAL",
          "We could not create the account. Try again."
        )
      return { userId: data.user.id }
    },
    async signOut() {
      await req().signOut()
    },
    async requestPasswordReset(email, redirectPath) {
      // Always succeeds for the caller, so the form never reveals which emails have accounts.
      await req()
        .requestPasswordReset({
          email,
          // The auth service sits on another domain, so the link must name ours in full.
          redirectTo: new URL(redirectPath, cfg.origin).href,
        })
        .catch(() => undefined)
    },
    async resetPassword(token, newPassword) {
      // A bad or used token comes back as 400 or 401; to the person it is the same expired link.
      const { error } = await req().resetPassword({ token, newPassword })
      if (error)
        throw new AppError(
          "VALIDATION",
          "This link has expired. Ask for a new one."
        )
    },
    async changeOwnPassword(currentPassword, newPassword) {
      const { error } = await req().changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      })
      // Better Auth answers a wrong current password with 400.
      if (error?.status === 400)
        throw new AppError("VALIDATION", "Email or password is incorrect.")
      fail(error, "Password not changed. Try again.")
    },
    admin: {
      async createUser({ name, email, password }) {
        const d = await asService((admin) =>
          admin.createUser({ name, email, password, role: "user" })
        )
        return { userId: d.user.id }
      },
      async findUserId(email) {
        const d = await asService((admin) =>
          admin.listUsers({
            query: {
              searchField: "email",
              searchOperator: "contains",
              searchValue: email,
              limit: 10,
            },
          })
        )
        const wanted = email.toLowerCase()
        return d.users.find((u) => u.email.toLowerCase() === wanted)?.id ?? null
      },
      async setUserPassword(userId, newPassword) {
        await asService((admin) =>
          admin.setUserPassword({ userId, newPassword })
        )
      },
      async banUser(userId, reason) {
        await asService((admin) => admin.banUser({ userId, banReason: reason }))
      },
      async unbanUser(userId) {
        await asService((admin) => admin.unbanUser({ userId }))
      },
      async revokeSessions(userId) {
        await asService((admin) => admin.revokeUserSessions({ userId }))
      },
    },
  }
}
