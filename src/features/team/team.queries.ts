import { queryOptions } from "@tanstack/react-query"
import {
  crossInstituteApprovalsFn,
  myInvitationsFn,
  teamViewFn,
} from "./team.functions"

export const teamKeys = {
  all: ["team"] as const,
  view: (researchId: string) => ["team", "view", researchId] as const,
  invitations: ["team", "invitations"] as const,
  approvals: (instituteId: string) =>
    ["team", "approvals", instituteId] as const,
}

export const teamViewQuery = (researchId: string) =>
  queryOptions({
    queryKey: teamKeys.view(researchId),
    queryFn: () => teamViewFn({ data: { researchId } }),
  })

export const myInvitationsQuery = queryOptions({
  queryKey: teamKeys.invitations,
  queryFn: () => myInvitationsFn(),
})

export const crossInstituteApprovalsQuery = (instituteId: string) =>
  queryOptions({
    queryKey: teamKeys.approvals(instituteId),
    queryFn: () => crossInstituteApprovalsFn({ data: { instituteId } }),
  })

export type TeamView = Awaited<ReturnType<typeof teamViewFn>>
export type Invitation = Awaited<ReturnType<typeof myInvitationsFn>>[number]
export type CrossInstituteItem = Awaited<
  ReturnType<typeof crossInstituteApprovalsFn>
>[number]
