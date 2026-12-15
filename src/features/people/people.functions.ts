import { createServerFn } from "@tanstack/react-start"
import { peopleQuery } from "@/domain/directory"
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
