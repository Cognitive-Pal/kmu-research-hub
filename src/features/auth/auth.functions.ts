import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { errorMiddleware, publicMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"
import { turnstileToken } from "@/domain/human-check"
import { emailFields, signInFields } from "@/domain/auth"
import type { Viewer } from "@/domain/authz"

/** `needsTags`: the person must pick an interest and a skill before going on. */
export type SessionView = Viewer & { needsTags: boolean }

/** Same-site paths only, so `next` can never send someone to another site. */
const safeNext = z
  .string()
  .regex(/^\/(?!\/)[\w\-/?=&.%]*$/)
  .optional()
  .catch(undefined)

/** Public: the Turnstile site key for forms with the bot check. */
export const turnstileSiteKeyFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .handler(() => process.env.TURNSTILE_SITE_KEY)

export const sessionFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .handler(async ({ context }): Promise<SessionView | null> => {
    if (!context.viewer) return null
    const { currentDeps } = await import("@/server/deps.server")
    const { needsTags } = await import("@/server/services/tags.server")
    return {
      ...context.viewer,
      needsTags: await needsTags(currentDeps(), context.viewer),
    }
  })

export const signInFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(signInFields.extend({ next: safeNext })))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { signIn } = await import("@/server/services/session.server")
    await enforceRateLimit("auth", ipKey())
    const r = await signIn(currentDeps(), data.email, data.password)
    return { to: r.to === "/first-sign-in" ? r.to : (data.next ?? r.to) }
  })

export const signOutFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .handler(async () => {
    const { getPorts } = await import("@/server/ports.server")
    await getPorts().auth.signOut()
  })

export const forgotPasswordFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(emailFields.extend({ turnstileToken })))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { clientIp } = await import("@/server/request-ip.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { requestPasswordReset } =
      await import("@/server/services/session.server")
    await enforceRateLimit("auth", ipKey())
    await requestPasswordReset(
      currentDeps(),
      data.email,
      data.turnstileToken,
      clientIp()
    )
  })

export const resetPasswordFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(
    validate(
      z.object({
        token: z.string().min(10).max(500),
        password: z.string().min(8, "Use at least 8 characters.").max(128),
      })
    )
  )
  .handler(async ({ data }) => {
    const { getPorts } = await import("@/server/ports.server")
    await getPorts().auth.resetPassword(data.token, data.password)
  })
