import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query"
import { auditInstitutesFn, auditLogFn, failedJobsFn } from "./ops.functions"

export type AuditFilters = {
  instituteId?: string
  action?: string
  actorId?: string
}

export const opsKeys = {
  audit: (f: AuditFilters) => ["ops", "audit", f] as const,
  failedJobs: ["ops", "failed-jobs"] as const,
  institutes: ["ops", "institutes"] as const,
}

/** 50 rows a page; "Show older" fetches the next page with the cursor. */
export const auditLogQuery = (f: AuditFilters) =>
  infiniteQueryOptions({
    queryKey: opsKeys.audit(f),
    queryFn: ({ pageParam }) =>
      auditLogFn({ data: { ...f, cursor: pageParam } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

export const failedJobsQuery = queryOptions({
  queryKey: opsKeys.failedJobs,
  queryFn: () => failedJobsFn(),
})

export const auditInstitutesQuery = queryOptions({
  queryKey: opsKeys.institutes,
  queryFn: () => auditInstitutesFn(),
})

export type AuditRow = Awaited<ReturnType<typeof auditLogFn>>["rows"][number]
