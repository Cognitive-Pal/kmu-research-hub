import { useInfiniteQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, DataTable, EmptyState, Select } from "@/components/rh"
import { AUDIT_ACTIONS, auditActionLabel } from "@/domain/audit"
import { formatDateTime } from "@/domain/dates"
import { auditLogQuery } from "./ops.queries"
import type { AuditFilters, AuditRow } from "./ops.queries"

const ACTION_OPTIONS = [
  { value: "", label: "All actions" },
  ...Object.entries(AUDIT_ACTIONS).map(([value, label]) => ({ value, label })),
]

/**
 * The audit log, newest first, 50 rows at a time. KMU admins pass `institutes` to get the
 * institute column and filter; an institute admin's list is limited to their institute on the server.
 */
export function AuditLogView({
  institutes,
}: {
  institutes?: Array<{ id: string; code: string }>
}) {
  const [filters, setFilters] = useState<AuditFilters>({})
  const [actorName, setActorName] = useState<string | null>(null)
  const q = useInfiniteQuery(auditLogQuery(filters))
  const rows = q.data?.pages.flatMap((p) => p.rows) ?? []
  const set = (patch: AuditFilters) => setFilters({ ...filters, ...patch })

  const columns = [
    { key: "when", label: "When", width: 170 },
    { key: "what", label: "What" },
    { key: "who", label: "Who", width: 200 },
    ...(institutes ? [{ key: "inst", label: "Institute", width: 110 }] : []),
    { key: "subject", label: "Record", width: 200 },
  ]

  const who = (r: AuditRow) =>
    r.actorId ? (
      <Button
        variant="link"
        onClick={() => {
          set({ actorId: r.actorId ?? undefined })
          setActorName(r.actorName ?? r.actorId)
        }}
      >
        {r.actorName ?? r.actorId}
      </Button>
    ) : (
      <span className="muted-s">System</span>
    )

  return (
    <>
      <div className="acc-tools">
        <div className="audit-filters">
          <Select
            aria-label="Action"
            options={ACTION_OPTIONS}
            value={filters.action ?? ""}
            onChange={(e) => set({ action: e.target.value || undefined })}
          />
          {institutes ? (
            <Select
              aria-label="Institute"
              options={[
                { value: "", label: "All institutes" },
                ...institutes.map((i) => ({ value: i.id, label: i.code })),
              ]}
              value={filters.instituteId ?? ""}
              onChange={(e) =>
                set({ instituteId: e.target.value || undefined })
              }
            />
          ) : null}
          {filters.actorId ? (
            <Button
              size="sm"
              iconRight="x"
              onClick={() => {
                set({ actorId: undefined })
                setActorName(null)
              }}
            >
              By {actorName}
            </Button>
          ) : null}
        </div>
      </div>
      {rows.length ? (
        <DataTable
          className="audit-t"
          columns={columns}
          rows={rows.map((r) => ({
            key: r.id,
            when: (
              <span className="audit-when">{formatDateTime(r.createdAt)}</span>
            ),
            what: auditActionLabel(r.action),
            who: who(r),
            inst: r.instituteCode ?? <span className="muted-s">–</span>,
            subject: <code className="audit-subject">{r.subjectId}</code>,
          }))}
        />
      ) : q.isPending ? null : (
        <EmptyState
          icon="table"
          title="Nothing logged here yet"
          body="Changes people make show up here, newest first."
        />
      )}
      {q.hasNextPage ? (
        <div className="audit-more">
          <Button
            loading={q.isFetchingNextPage}
            onClick={() => void q.fetchNextPage()}
          >
            Show older
          </Button>
        </div>
      ) : null}
    </>
  )
}
