import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { researchRef } from "@/domain/research"
import {
  approveInput,
  confirmStudentInput,
  declineInput,
  noteInput,
} from "@/domain/supervision"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const requestRef = z.object({ requestId: z.string().min(1).max(64) })

export const requestsInboxFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ status: z.enum(["pending", "decided"]) })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { requestsInbox } =
      await import("@/server/services/supervision.server")
    return requestsInbox(currentDeps(), context.viewer, data)
  })

export const requestDetailFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(requestRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { requestDetail } =
      await import("@/server/services/supervision.server")
    return requestDetail(currentDeps(), context.viewer, data.requestId)
  })

export const supervisedResearchFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ view: z.enum(["review", "students"]) })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { supervisedResearch } =
      await import("@/server/services/supervision.server")
    return supervisedResearch(currentDeps(), context.viewer, data)
  })

export const reviewDetailFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(researchRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { reviewDetail } =
      await import("@/server/services/supervision.server")
    return reviewDetail(currentDeps(), context.viewer, data.researchId)
  })

export const myPlacesFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myPlaces } = await import("@/server/services/supervision.server")
    return myPlaces(currentDeps(), context.viewer)
  })

export const confirmStudentFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(confirmStudentInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { confirmStudent } =
      await import("@/server/services/supervision.server")
    await confirmStudent(currentDeps(), context.viewer, data)
  })

export const acceptRequestFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(requestRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { acceptRequest } =
      await import("@/server/services/supervision.server")
    await acceptRequest(currentDeps(), context.viewer, data.requestId)
  })

export const declineRequestFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(declineInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { declineRequest } =
      await import("@/server/services/supervision.server")
    await declineRequest(
      currentDeps(),
      context.viewer,
      data.requestId,
      data.reason
    )
  })

export const approveTitleFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(approveInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { approveTitle } =
      await import("@/server/services/supervision.server")
    return approveTitle(currentDeps(), context.viewer, data)
  })

export const askRevisionFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(noteInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { askRevision } = await import("@/server/services/supervision.server")
    await askRevision(currentDeps(), context.viewer, data)
  })

export const rejectTitleFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(noteInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { rejectTitle } = await import("@/server/services/supervision.server")
    await rejectTitle(currentDeps(), context.viewer, data)
  })
