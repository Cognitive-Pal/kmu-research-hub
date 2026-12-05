import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { importInput, supervisorInput } from "@/domain/staff"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const id = z.string().min(1).max(64)
const person = z.object({ userId: id })

export const adminInstituteFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ instituteId: id })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { adminInstitute } = await import("@/server/services/staff.server")
    return adminInstitute(currentDeps(), context.viewer, data.instituteId)
  })

export const supervisorsListFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      z.object({ instituteId: id, search: z.string().max(120).optional() })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { supervisorsList } = await import("@/server/services/staff.server")
    return supervisorsList(currentDeps(), context.viewer, data)
  })

export const addSupervisorFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(supervisorInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { addSupervisor } = await import("@/server/services/staff.server")
    const { enforceRateLimit } = await import("@/server/rate-limit.server")
    await enforceRateLimit("slip", context.viewer.userId)
    return addSupervisor(currentDeps(), context.viewer, data)
  })

export const importFacultyFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(importInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { importFaculty } = await import("@/server/services/staff.server")
    const { enforceRateLimit } = await import("@/server/rate-limit.server")
    await enforceRateLimit("slip", context.viewer.userId)
    return importFaculty(currentDeps(), context.viewer, data)
  })

export const newSlipFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(person))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { newSlip } = await import("@/server/services/staff.server")
    const { enforceRateLimit } = await import("@/server/rate-limit.server")
    await enforceRateLimit("slip", context.viewer.userId)
    return newSlip(currentDeps(), context.viewer, data.userId)
  })

export const resendInvitationFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(person))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { resendInvitation } = await import("@/server/services/staff.server")
    await resendInvitation(currentDeps(), context.viewer, data.userId)
  })

export const deactivateStaffFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      person.extend({
        reason: z.string().trim().min(3, "Say why, in a few words.").max(300),
      })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { deactivateStaff } = await import("@/server/services/staff.server")
    await deactivateStaff(
      currentDeps(),
      context.viewer,
      data.userId,
      data.reason
    )
  })

export const reactivateStaffFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(person))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { reactivateStaff } = await import("@/server/services/staff.server")
    await reactivateStaff(currentDeps(), context.viewer, data.userId)
  })
