import { createMiddleware } from "@tanstack/react-start"
import { isNotFound, isRedirect } from "@tanstack/react-router"
import { AppError, toAppError } from "@/lib/app-error"
import { loadViewer } from "@/server/viewer.server"

export const errorMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    try {
      return await next()
    } catch (error) {
      if (isRedirect(error) || isNotFound(error)) throw error
      throw toAppError(error)
    }
  }
)

/** Anyone; `viewer` is null when signed out. Library and public forms. */
export const publicMiddleware = createMiddleware({ type: "function" })
  .middleware([errorMiddleware])
  .server(async ({ next }) => next({ context: { viewer: await loadViewer() } }))

/** Signed in, password already chosen. Everything that is not public. */
export const authedMiddleware = createMiddleware({ type: "function" })
  .middleware([errorMiddleware])
  .server(async ({ next }) => {
    const viewer = await loadViewer()
    if (!viewer) throw new AppError("UNAUTHENTICATED", "Sign in to continue.")
    if (viewer.mustChangePassword)
      throw new AppError(
        "PASSWORD_CHANGE_REQUIRED",
        "Choose your own password first."
      )
    return next({ context: { viewer } })
  })

/** Signed in, and allowed while a one-time password is still in use (first sign-in, sign out). */
export const passwordChangeMiddleware = createMiddleware({ type: "function" })
  .middleware([errorMiddleware])
  .server(async ({ next }) => {
    const viewer = await loadViewer()
    if (!viewer) throw new AppError("UNAUTHENTICATED", "Sign in to continue.")
    return next({ context: { viewer } })
  })
