import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { profileInput, programsInput } from "@/domain/institutes"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const institute = z.object({ instituteId: z.string().min(1).max(64) })

export const getSetupFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(institute))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { getSetup } =
      await import("@/server/services/institutes-setup.server")
    return getSetup(currentDeps(), context.viewer, data.instituteId)
  })

export const listProgramsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(institute))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { listPrograms } =
      await import("@/server/services/institutes-setup.server")
    return listPrograms(currentDeps(), context.viewer, data.instituteId)
  })

export const updateProfileFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(profileInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { updateInstituteProfile } =
      await import("@/server/services/institutes-setup.server")
    await updateInstituteProfile(currentDeps(), context.viewer, data)
  })

export const saveProgramsFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(programsInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { savePrograms } =
      await import("@/server/services/institutes-setup.server")
    await savePrograms(currentDeps(), context.viewer, data)
  })

export const goLiveFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(institute))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { goLive } = await import("@/server/services/institutes-setup.server")
    await goLive(currentDeps(), context.viewer, data.instituteId)
  })

export const instituteOverviewFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(institute))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { instituteOverview } =
      await import("@/server/services/overview.server")
    return instituteOverview(currentDeps(), context.viewer, data.instituteId)
  })
