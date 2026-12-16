import { createServerFn } from "@tanstack/react-start"
import { contactInput, peopleQuery } from "@/domain/directory"
import { errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const searchPeopleFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(peopleQuery))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchDirectory } =
      await import("@/server/services/directory.server")
    return searchDirectory(currentDeps(), data)
  })

/** Public. Returns nothing, so no part of the recipient's record can reach the browser. */
export const sendMessageFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(contactInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { clientIp } = await import("@/server/request-ip.server")
    const { sendContactMessage } =
      await import("@/server/services/contact.server")
    await enforceRateLimit("form", ipKey())
    await sendContactMessage(currentDeps(), data, clientIp())
  })
