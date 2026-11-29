import { createServerFn } from "@tanstack/react-start"
import { academicInput, accountInput } from "@/domain/students"
import { authedMiddleware, errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const registerFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(accountInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { registerStudentAccount } =
      await import("@/server/services/students.server")
    await registerStudentAccount(currentDeps(), data)
  })

export const registrationOptionsFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .handler(async () => {
    const { currentDeps } = await import("@/server/deps.server")
    const { registrationOptions } =
      await import("@/server/services/students.server")
    return registrationOptions(currentDeps())
  })

export const saveAcademicFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(academicInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { saveAcademicDetails } =
      await import("@/server/services/students.server")
    return saveAcademicDetails(currentDeps(), context.viewer, data)
  })

export const myAcademicDetailsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myAcademicDetails } =
      await import("@/server/services/students.server")
    return myAcademicDetails(currentDeps(), context.viewer)
  })

export const studentHomeFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { studentHome } = await import("@/server/services/students.server")
    return studentHome(currentDeps(), context.viewer)
  })
