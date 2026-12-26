import { queryOptions } from "@tanstack/react-query"
import { MIN_SEARCH, searchKey } from "@/domain/team"
import {
  crossInstituteApprovalsFn,
  myInvitationsFn,
  searchCoAuthorsFn,
  teamViewFn,
} from "./team.functions"

export const teamKeys = {
  all: ["team"] as const,
  view: (researchId: string) => ["team", "view", researchId] as const,
  search: (researchId: string | undefined, key: string) =>
    ["team", "search", researchId ?? null, key] as const,
  invitations: ["team", "invitations"] as const,
  approvals: (instituteId: string) =>
    ["team", "approvals", instituteId] as const,
}

export const teamViewQuery = (researchId: string) =>
  queryOptions({
    queryKey: teamKeys.view(researchId),
    queryFn: () => teamViewFn({ data: { researchId } }),
  })

export const coAuthorSearchQuery = (
  researchId: string | undefined,
  query: string
) =>
  queryOptions({
    queryKey: teamKeys.search(researchId, searchKey(query)),
    queryFn: () => searchCoAuthorsFn({ data: { researchId, query } }),
    enabled: searchKey(query).length >= MIN_SEARCH,
    retry: false,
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

export type FoundStudent = Awaited<ReturnType<typeof searchCoAuthorsFn>>[number]
export type TeamView = Awaited<ReturnType<typeof teamViewFn>>
export type Invitation = Awaited<ReturnType<typeof myInvitationsFn>>[number]
export type CrossInstituteItem = Awaited<
  ReturnType<typeof crossInstituteApprovalsFn>
>[number]
