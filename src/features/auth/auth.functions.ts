import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { errorMiddleware, publicMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"
import type { Viewer } from "@/domain/authz"

export type SessionView = Viewer

const email = z.email("Enter a valid email address.").max(254)
/** Same-site paths only, so `next` can never send someone to another site. */
const safeNext = z
  .string()
  .regex(/^\/(?!\/)[\w\-/?=&.%]*$/)
  .optional()
  .catch(undefined)

export const sessionFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .handler(({ context }): SessionView | null => context.viewer)

export const signInFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(
    validate(
      z.object({
        email,
        password: z.string().min(1, "Enter your password.").max(128),
        next: safeNext,
      })
    )
  )
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { signIn } = await import("@/server/services/session.server")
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
  .validator(validate(z.object({ email })))
  .handler(async ({ data }) => {
    const { getPorts } = await import("@/server/ports.server")
    await getPorts().auth.requestPasswordReset(data.email, "/reset-password")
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
