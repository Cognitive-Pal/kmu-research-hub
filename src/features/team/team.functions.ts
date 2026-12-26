import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { researchRef } from "@/domain/research"
import {
  crossInstituteInput,
  inviteCoAuthorsInput,
  memberInput,
  respondInput,
  searchCoAuthorsInput,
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

/** POST, so a typed CNIC never ends up in a URL or a request log. */
export const searchCoAuthorsFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(searchCoAuthorsInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchCoAuthors } = await import("@/server/services/team.server")
    const { enforceRateLimit } = await import("@/server/rate-limit.server")
    await enforceRateLimit("check", `co-authors:${context.viewer.userId}`)
    return searchCoAuthors(currentDeps(), context.viewer, data)
  })

export const inviteCoAuthorsFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(inviteCoAuthorsInput))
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
