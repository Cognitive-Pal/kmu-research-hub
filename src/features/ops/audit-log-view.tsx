import { useInfiniteQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Combobox,
  DataTable,
  EmptyState,
  SAMPLE,
  Select,
  SkelText,
  useInSkeleton,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { AUDIT_ACTIONS, auditActionLabel } from "@/domain/audit"
import { formatDateTime } from "@/domain/dates"
import { auditLogQuery } from "./ops.queries"
import type { AuditFilters, AuditRow } from "./ops.queries"

const ACTION_OPTIONS = [
  { value: "", label: "All actions" },
  ...Object.entries(AUDIT_ACTIONS).map(([value, label]) => ({ value, label })),
]

const auditColumns = (withInstitute: boolean) => [
  { key: "when", label: "When", width: 170 },
  { key: "what", label: "What" },
  { key: "who", label: "Who", width: 200 },
  ...(withInstitute ? [{ key: "inst", label: "Institute", width: 110 }] : []),
  { key: "subject", label: "Record", width: 200 },
]

/** Rows of usual size, for a skeleton. */
const SAMPLE_ROWS: Array<AuditRow> = [0, 1, 2, 3, 4, 5].map((i) => ({
  id: `sample-${i}`,
  action: "supervisor.registered",
  subjectType: "profile",
  subjectId: "3b5fb3ff-259a-40b5-bb2e-1b4d5e37e953",
  createdAt: new Date(2026, 11, 5, 14, 32),
  actorId: "sample",
  actorName: SAMPLE.supervisor,
  instituteCode: "IPMR",
}))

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
  // A page skeleton draws sample rows instead of fetching.
  const skeleton = useInSkeleton()
  const q = useInfiniteQuery({ ...auditLogQuery(filters), enabled: !skeleton })
  const rows = skeleton
    ? SAMPLE_ROWS
    : (q.data?.pages.flatMap((p) => p.rows) ?? [])
  const set = (patch: AuditFilters) => setFilters({ ...filters, ...patch })
  const table = (rows: Array<AuditRow>) => (
    <AuditTable
      rows={rows}
      withInstitute={!!institutes}
      onActor={(r) => {
        set({ actorId: r.actorId ?? undefined })
        setActorName(r.actorName ?? r.actorId)
      }}
    />
  )

  return (
    <>
      <div className="acc-tools">
        <div className="audit-filters">
          <Select
            aria-label="Action"
            options={ACTION_OPTIONS}
            value={filters.action ?? ""}
            onValueChange={(v) => set({ action: v || undefined })}
          />
          {institutes ? (
            <Combobox
              aria-label="Institute"
              empty="No institute matches."
              options={[
                { value: "", label: "All institutes" },
                ...institutes.map((i) => ({ value: i.id, label: i.code })),
              ]}
              value={filters.instituteId ?? ""}
              onValueChange={(v) => set({ instituteId: v || undefined })}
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
        table(rows)
      ) : q.isPending ? (
        <PendingPage>{table(SAMPLE_ROWS)}</PendingPage>
      ) : (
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

function AuditTable({
  rows,
  withInstitute,
  onActor,
}: {
  rows: Array<AuditRow>
  withInstitute: boolean
  onActor: (r: AuditRow) => void
}) {
  return (
    <DataTable
      className="audit-t"
      columns={auditColumns(withInstitute)}
      rows={rows.map((r) => ({
        key: r.id,
        when: (
          <span className="audit-when">
            <SkelText>{formatDateTime(r.createdAt)}</SkelText>
          </span>
        ),
        what: auditActionLabel(r.action),
        who: r.actorId ? (
          <Button variant="link" onClick={() => onActor(r)}>
            <SkelText>{r.actorName ?? r.actorId}</SkelText>
          </Button>
        ) : (
          <span className="muted-s">
            <SkelText>System</SkelText>
          </span>
        ),
        inst: r.instituteCode ?? <span className="muted-s">–</span>,
        subject: (
          <code className="audit-subject">
            <SkelText>{r.subjectId}</SkelText>
          </code>
        ),
      }))}
    />
  )
}
