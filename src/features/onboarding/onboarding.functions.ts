import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { supervisorProfileInput } from "@/domain/staff"
import {
  authedMiddleware,
  errorMiddleware,
  passwordChangeMiddleware,
} from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const password = z.string().min(1).max(128)
/** Any string: unknown links get the same "expired" page as old ones. */
const token = z.string().max(200)

export const firstSignInFn = createServerFn({ method: "POST" })
  .middleware([passwordChangeMiddleware])
  .validator(
    validate(z.object({ currentPassword: password, newPassword: password }))
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { completeFirstSignIn } =
      await import("@/server/services/onboarding.server")
    return completeFirstSignIn(currentDeps(), context.viewer, data)
  })

export const invitationInfoFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(z.object({ token })))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { invitationInfo } =
      await import("@/server/services/onboarding.server")
    return invitationInfo(currentDeps(), data.token)
  })

export const acceptInvitationFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(z.object({ token, newPassword: password })))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { acceptInvitation } =
      await import("@/server/services/onboarding.server")
    return acceptInvitation(currentDeps(), data)
  })

export const supervisorProfileFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { supervisorProfile } =
      await import("@/server/services/onboarding.server")
    return supervisorProfile(currentDeps(), context.viewer)
  })

export const saveSupervisorProfileFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(supervisorProfileInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { saveSupervisorProfile } =
      await import("@/server/services/onboarding.server")
    await saveSupervisorProfile(currentDeps(), context.viewer, data)
  })
