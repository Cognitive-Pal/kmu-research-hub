import { createServerFn } from "@tanstack/react-start"
import { facultyRegisterInput } from "@/domain/faculty"
import { errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const registerFacultyFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(facultyRegisterInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { clientIp } = await import("@/server/request-ip.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { registerFacultyAccount } =
      await import("@/server/services/faculty.server")
    await enforceRateLimit("auth", ipKey())
    await registerFacultyAccount(currentDeps(), data, clientIp())
  })

export const facultyOptionsFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .handler(async () => {
    const { currentDeps } = await import("@/server/deps.server")
    const { facultyRegistrationOptions } =
      await import("@/server/services/faculty.server")
    return facultyRegistrationOptions(currentDeps())
  })
