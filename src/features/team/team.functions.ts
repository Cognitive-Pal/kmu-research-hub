import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { researchRef } from "@/domain/research"
import {
  checkNumbersInput,
  crossInstituteInput,
  inviteNumbersInput,
  memberInput,
  respondInput,
} from "@/domain/team"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const instituteRef = z.object({ instituteId: z.string().min(1).max(64) })

export const teamViewFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(researchRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { teamView } = await import("@/server/services/team.server")
    return teamView(currentDeps(), context.viewer, data.researchId)
  })

export const checkCoAuthorsFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(checkNumbersInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { checkCoAuthors } = await import("@/server/services/team.server")
    return checkCoAuthors(currentDeps(), context.viewer, data)
  })

export const inviteCoAuthorsFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(inviteNumbersInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { inviteCoAuthors } = await import("@/server/services/team.server")
    return inviteCoAuthors(currentDeps(), context.viewer, data)
  })

export const respondToInvitationFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(respondInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { respondToInvitation } =
      await import("@/server/services/team.server")
    await respondToInvitation(currentDeps(), context.viewer, data)
  })

export const removeMemberFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(memberInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { removeMember } = await import("@/server/services/team.server")
    await removeMember(currentDeps(), context.viewer, data)
  })

export const myInvitationsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myInvitations } = await import("@/server/services/team.server")
    return myInvitations(currentDeps(), context.viewer)
  })

export const crossInstituteApprovalsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(instituteRef))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { crossInstituteApprovals } =
      await import("@/server/services/team.server")
    return crossInstituteApprovals(
      currentDeps(),
      context.viewer,
      data.instituteId
    )
  })

export const approveCrossInstituteFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(crossInstituteInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { approveCrossInstitute } =
      await import("@/server/services/team.server")
    await approveCrossInstitute(currentDeps(), context.viewer, data)
  })
