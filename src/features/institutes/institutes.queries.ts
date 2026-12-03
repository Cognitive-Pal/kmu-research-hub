import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import {
  listInstitutesFn,
  requestDetailsFn,
  requestForChangesFn,
  turnstileSiteKeyFn,
} from "./institutes.functions"
import type { Stage } from "@/domain/institutes"

export type StageFilter = Stage | "all"

export const institutesKeys = {
  all: ["institutes"] as const,
  list: (stage: StageFilter, search: string) =>
    ["institutes", "list", stage, search] as const,
  request: (id: string) => ["institutes", "request", id] as const,
}

export const institutesQuery = (stage: StageFilter = "all", search = "") =>
  queryOptions({
    queryKey: institutesKeys.list(stage, search),
    queryFn: () =>
      listInstitutesFn({ data: { stage, search: search || undefined } }),
    placeholderData: keepPreviousData,
  })

export const requestDetailsQuery = (id: string) =>
  queryOptions({
    queryKey: institutesKeys.request(id),
    queryFn: () => requestDetailsFn({ data: { id } }),
  })

export const turnstileSiteKeyQuery = queryOptions({
  queryKey: ["turnstile-site-key"],
  queryFn: () => turnstileSiteKeyFn(),
  staleTime: Infinity,
})

export const requestForChangesQuery = (ref: string, token: string) =>
  queryOptions({
    queryKey: ["institute-request-changes", ref, token],
    queryFn: () => requestForChangesFn({ data: { ref, token } }),
    retry: false,
  })

export type InstitutesList = Awaited<ReturnType<typeof listInstitutesFn>>
export type InstituteListRow = InstitutesList["institutes"][number]
export type RequestDetails = Awaited<ReturnType<typeof requestDetailsFn>>
