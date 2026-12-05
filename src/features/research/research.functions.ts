import { createServerFn } from "@tanstack/react-start"
import {
  checkInput,
  draftInput,
  researchRef,
  sendInput,
} from "@/domain/research"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const myResearchFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myResearch } = await import("@/server/services/research.server")
    return myResearch(currentDeps(), context.viewer)
  })

export const researchViewFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(researchRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { researchView } = await import("@/server/services/research.server")
    return researchView(currentDeps(), context.viewer, data.researchId)
  })

export const newResearchOptionsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { newResearchOptions } =
      await import("@/server/services/research.server")
    return newResearchOptions(currentDeps(), context.viewer)
  })

/** The live check while typing; with `researchId` the research points at the new check. */
export const checkTitleFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(checkInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { runCheck } = await import("@/server/services/check.server")
    const { enforceRateLimit } = await import("@/server/rate-limit.server")
    await enforceRateLimit("check", context.viewer.userId)
    return runCheck(currentDeps(), context.viewer, {
      researchId: data.researchId ?? null,
      title: data.title,
      keywords: data.keywords,
    })
  })

export const saveDraftFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(draftInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { saveDraft } = await import("@/server/services/research.server")
    return saveDraft(currentDeps(), context.viewer, data)
  })

export const sendToSupervisorFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(sendInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { sendToSupervisor } =
      await import("@/server/services/research.server")
    return sendToSupervisor(currentDeps(), context.viewer, data)
  })

export const withdrawRequestFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(researchRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { withdrawRequest } =
      await import("@/server/services/research.server")
    await withdrawRequest(currentDeps(), context.viewer, data.researchId)
  })

export const resendAfterRevisionFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(researchRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { resendAfterRevision } =
      await import("@/server/services/research.server")
    await resendAfterRevision(currentDeps(), context.viewer, data.researchId)
  })

export const testTitleFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(checkInput.omit({ researchId: true })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { testTitle } = await import("@/server/services/check.server")
    const { enforceRateLimit } = await import("@/server/rate-limit.server")
    await enforceRateLimit("check", context.viewer.userId)
    return testTitle(currentDeps(), context.viewer, data)
  })
