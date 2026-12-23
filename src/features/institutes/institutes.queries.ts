import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import {
  listInstitutesFn,
  requestDetailsFn,
  requestForChangesFn,
} from "./institutes.functions"
import type { z } from "zod"
import type { Stage, instituteListInput } from "@/domain/institutes"

export type StageFilter = Stage | "all"
/** The institute list's URL state. Without `stage` it shows all institutes. */
export type InstituteListState = z.input<typeof instituteListInput>

export const institutesKeys = {
  all: ["institutes"] as const,
  list: (state: InstituteListState) => ["institutes", "list", state] as const,
  request: (id: string) => ["institutes", "request", id] as const,
}

export const institutesQuery = (state: InstituteListState = {}) =>
  queryOptions({
    queryKey: institutesKeys.list(state),
    queryFn: () => listInstitutesFn({ data: state }),
    placeholderData: keepPreviousData,
  })

export const requestDetailsQuery = (id: string) =>
  queryOptions({
    queryKey: institutesKeys.request(id),
    queryFn: () => requestDetailsFn({ data: { id } }),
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
