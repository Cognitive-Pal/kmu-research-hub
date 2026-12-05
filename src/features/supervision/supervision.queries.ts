import { queryOptions } from "@tanstack/react-query"
import {
  myPlacesFn,
  requestDetailFn,
  requestsInboxFn,
  reviewDetailFn,
  supervisedResearchFn,
} from "./supervision.functions"

export const supervisionKeys = {
  all: ["supervision"] as const,
  inbox: (status: "pending" | "decided") =>
    ["supervision", "inbox", status] as const,
  request: (requestId: string) =>
    ["supervision", "request", requestId] as const,
  list: (view: "review" | "students") => ["supervision", "list", view] as const,
  review: (researchId: string) =>
    ["supervision", "review", researchId] as const,
  places: ["supervision", "places"] as const,
}

export const inboxQuery = (status: "pending" | "decided") =>
  queryOptions({
    queryKey: supervisionKeys.inbox(status),
    queryFn: () => requestsInboxFn({ data: { status } }),
  })

export const requestDetailQuery = (requestId: string) =>
  queryOptions({
    queryKey: supervisionKeys.request(requestId),
    queryFn: () => requestDetailFn({ data: { requestId } }),
  })

export const supervisedQuery = (view: "review" | "students") =>
  queryOptions({
    queryKey: supervisionKeys.list(view),
    queryFn: () => supervisedResearchFn({ data: { view } }),
  })

export const reviewDetailQuery = (researchId: string) =>
  queryOptions({
    queryKey: supervisionKeys.review(researchId),
    queryFn: () => reviewDetailFn({ data: { researchId } }),
  })

export const placesQuery = queryOptions({
  queryKey: supervisionKeys.places,
  queryFn: () => myPlacesFn(),
})

export type InboxItem = Awaited<ReturnType<typeof requestsInboxFn>>[number]
export type RequestDetail = Awaited<ReturnType<typeof requestDetailFn>>
export type SupervisedItem = Awaited<
  ReturnType<typeof supervisedResearchFn>
>[number]
export type CaseFile = Awaited<ReturnType<typeof reviewDetailFn>>
