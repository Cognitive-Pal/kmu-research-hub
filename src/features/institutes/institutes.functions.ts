import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  STAGES,
  addInstituteInput,
  editInstituteInput,
  instituteRequestInput,
  reviewInput,
} from "@/domain/institutes"
import { authedMiddleware, errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const id = z.string().min(1).max(64)
const link = z.object({
  ref: z.string().min(1).max(40),
  token: z.string().min(1).max(200),
})

export const submitInstituteRequestFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(instituteRequestInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { clientIp } = await import("@/server/request-ip.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { submitInstituteRequest } =
      await import("@/server/services/institutes-requests.server")
    await enforceRateLimit("form", ipKey())
    return submitInstituteRequest(currentDeps(), data, clientIp())
  })

export const requestForChangesFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(link))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { requestForChanges } =
      await import("@/server/services/institutes-requests.server")
    return requestForChanges(currentDeps(), data.ref, data.token)
  })

export const resubmitInstituteRequestFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(link.extend({ request: instituteRequestInput })))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { clientIp } = await import("@/server/request-ip.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { resubmitInstituteRequest } =
      await import("@/server/services/institutes-requests.server")
    await enforceRateLimit("form", ipKey())
    return resubmitInstituteRequest(currentDeps(), data, clientIp())
  })

export const listInstitutesFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      z.object({
        stage: z.enum([...STAGES, "all"]).optional(),
        search: z.string().max(120).optional(),
      })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { listInstitutes } =
      await import("@/server/services/institutes.server")
    return listInstitutes(currentDeps(), context.viewer, data)
  })

export const addInstituteFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(addInstituteInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { addInstitute } = await import("@/server/services/institutes.server")
    return addInstitute(currentDeps(), context.viewer, data)
  })

export const editInstituteFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(editInstituteInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { editInstitute } =
      await import("@/server/services/institutes-edit.server")
    await editInstitute(currentDeps(), context.viewer, data)
  })

export const requestDetailsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ id })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { requestDetails } =
      await import("@/server/services/institutes-requests.server")
    return requestDetails(currentDeps(), context.viewer, data.id)
  })

export const reviewRequestFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(reviewInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { reviewRequest } =
      await import("@/server/services/institutes-requests.server")
    await reviewRequest(currentDeps(), context.viewer, data)
  })

export const suspendInstituteFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      z.object({
        id,
        reason: z.string().trim().min(3, "Say why, in a few words.").max(300),
      })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { suspendInstitute } =
      await import("@/server/services/institutes.server")
    await suspendInstitute(currentDeps(), context.viewer, data.id, data.reason)
  })

export const reactivateInstituteFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ id })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { reactivateInstitute } =
      await import("@/server/services/institutes.server")
    await reactivateInstitute(currentDeps(), context.viewer, data.id)
  })
