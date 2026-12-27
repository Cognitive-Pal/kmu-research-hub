import { createServerFn } from "@tanstack/react-start"
import { authedMiddleware } from "@/features/shared/middleware"

export const myPastThesesFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myPastTheses } = await import("@/server/services/archive.server")
    return myPastTheses(currentDeps(), context.viewer)
  })
