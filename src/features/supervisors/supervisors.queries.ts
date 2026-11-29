import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { adminInstituteFn, supervisorsListFn } from "./supervisors.functions"
import type { addSupervisorFn } from "./supervisors.functions"

export const supervisorsKeys = {
  all: ["supervisors"] as const,
  list: (instituteId: string, search: string) =>
    ["supervisors", instituteId, search] as const,
  institute: (instituteId: string) => ["admin-institute", instituteId] as const,
}

export const supervisorsQuery = (instituteId: string, search = "") =>
  queryOptions({
    queryKey: supervisorsKeys.list(instituteId, search),
    queryFn: () =>
      supervisorsListFn({ data: { instituteId, search: search || undefined } }),
    placeholderData: keepPreviousData,
  })

export const adminInstituteQuery = (instituteId: string) =>
  queryOptions({
    queryKey: supervisorsKeys.institute(instituteId),
    queryFn: () => adminInstituteFn({ data: { instituteId } }),
    staleTime: 10 * 60_000,
  })

export type SupervisorRow = Awaited<
  ReturnType<typeof supervisorsListFn>
>[number]
export type Slip = NonNullable<
  Awaited<ReturnType<typeof addSupervisorFn>>["slip"]
>
