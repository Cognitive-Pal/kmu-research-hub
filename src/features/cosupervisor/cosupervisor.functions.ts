import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  addKmuCoSupervisorInput,
  decideOutsideInput,
  outsideCoSupervisorInput,
  researchIdInput,
  searchCoSupervisorsInput,
} from "@/domain/cosupervisor"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const instituteRef = z.object({ instituteId: z.string().min(1).max(64) })

export const coSupervisorPanelFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(researchIdInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { coSupervisorPanel } =
      await import("@/server/services/cosupervisor.server")
    return coSupervisorPanel(currentDeps(), context.viewer, data.researchId)
  })

export const searchCoSupervisorsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(searchCoSupervisorsInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchCoSupervisors } =
      await import("@/server/services/cosupervisor.server")
    return searchCoSupervisors(currentDeps(), context.viewer, data)
  })

export const addKmuCoSupervisorFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(addKmuCoSupervisorInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { addKmuCoSupervisor } =
      await import("@/server/services/cosupervisor.server")
    await addKmuCoSupervisor(currentDeps(), context.viewer, data)
  })

export const requestOutsideCoSupervisorFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(outsideCoSupervisorInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { requestOutsideCoSupervisor } =
      await import("@/server/services/cosupervisor.server")
    return requestOutsideCoSupervisor(currentDeps(), context.viewer, data)
  })

export const removeCoSupervisorFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(researchIdInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { removeCoSupervisor } =
      await import("@/server/services/cosupervisor.server")
    await removeCoSupervisor(currentDeps(), context.viewer, data)
  })

export const outsideApprovalsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(instituteRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { outsideCoSupervisorApprovals } =
      await import("@/server/services/cosupervisor.server")
    return outsideCoSupervisorApprovals(
      currentDeps(),
      context.viewer,
      data.instituteId
    )
  })

export const decideOutsideCoSupervisorFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(decideOutsideInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { decideOutsideCoSupervisor } =
      await import("@/server/services/cosupervisor.server")
    await decideOutsideCoSupervisor(currentDeps(), context.viewer, data)
  })

export const coSupervisedListFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { coSupervisedList } =
      await import("@/server/services/cosupervisor.server")
    return coSupervisedList(currentDeps(), context.viewer)
  })

export const coSupervisedViewFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(researchIdInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { coSupervisedView } =
      await import("@/server/services/cosupervisor.server")
    return coSupervisedView(currentDeps(), context.viewer, data.researchId)
  })
