import { createServerFn } from "@tanstack/react-start"
import { commentInput } from "@/domain/comments"
import { researchRef } from "@/domain/research"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const timelineFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(researchRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { researchTimeline } =
      await import("@/server/services/comments.server")
    return researchTimeline(currentDeps(), context.viewer, data.researchId)
  })

export const addCommentFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(commentInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { addComment } = await import("@/server/services/comments.server")
    return addComment(currentDeps(), context.viewer, data)
  })
