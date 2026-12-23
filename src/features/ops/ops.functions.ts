import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const id = z.string().min(1).max(64)

export const auditLogFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      z.object({
        instituteId: id.optional(),
        action: z.string().max(64).optional(),
        actorId: id.optional(),
        cursor: z.string().max(120).optional(),
      })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { auditLog } = await import("@/server/services/ops.server")
    return auditLog(currentDeps(), context.viewer, data)
  })

export const failedJobsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { failedJobs } = await import("@/server/services/ops.server")
    return failedJobs(currentDeps(), context.viewer)
  })

export const retryJobFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ jobId: id })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { retryJob } = await import("@/server/services/ops.server")
    await retryJob(currentDeps(), context.viewer, data.jobId)
  })

export const auditInstitutesFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { auditInstitutes } = await import("@/server/services/ops.server")
    return auditInstitutes(currentDeps(), context.viewer)
  })
