import { queryOptions } from "@tanstack/react-query"
import {
  coSupervisedListFn,
  coSupervisedViewFn,
  coSupervisorPanelFn,
  outsideApprovalsFn,
  searchCoSupervisorsFn,
} from "./cosupervisor.functions"

export const coSupervisorKeys = {
  all: ["cosupervisor"] as const,
  panel: (researchId: string) => ["cosupervisor", "panel", researchId] as const,
  search: (researchId: string, query: string) =>
    ["cosupervisor", "search", researchId, query] as const,
  approvals: (instituteId: string) =>
    ["cosupervisor", "approvals", instituteId] as const,
  list: ["cosupervisor", "list"] as const,
  view: (researchId: string) => ["cosupervisor", "view", researchId] as const,
}

export const coSupervisorPanelQuery = (researchId: string) =>
  queryOptions({
    queryKey: coSupervisorKeys.panel(researchId),
    queryFn: () => coSupervisorPanelFn({ data: { researchId } }),
  })

export const searchCoSupervisorsQuery = (researchId: string, query: string) =>
  queryOptions({
    queryKey: coSupervisorKeys.search(researchId, query),
    queryFn: () => searchCoSupervisorsFn({ data: { researchId, query } }),
  })

export const outsideApprovalsQuery = (instituteId: string) =>
  queryOptions({
    queryKey: coSupervisorKeys.approvals(instituteId),
    queryFn: () => outsideApprovalsFn({ data: { instituteId } }),
  })

export const coSupervisedListQuery = queryOptions({
  queryKey: coSupervisorKeys.list,
  queryFn: () => coSupervisedListFn(),
})

export const coSupervisedViewQuery = (researchId: string) =>
  queryOptions({
    queryKey: coSupervisorKeys.view(researchId),
    queryFn: () => coSupervisedViewFn({ data: { researchId } }),
  })

export type OutsideRequest = Awaited<
  ReturnType<typeof outsideApprovalsFn>
>[number]
export type FacultyMatch = Awaited<
  ReturnType<typeof searchCoSupervisorsFn>
>[number]
export type CoSupervisedItem = Awaited<
  ReturnType<typeof coSupervisedListFn>
>[number]
export type CoSupervisedView = Awaited<ReturnType<typeof coSupervisedViewFn>>
