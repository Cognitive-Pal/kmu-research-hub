import { createFileRoute } from "@tanstack/react-router"
import {
  keepPreviousData,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { useState } from "react"
import {
  EmptyState,
  Notice,
  SAMPLE,
  SearchBar,
  SkelText,
} from "@/components/rh"
import { LoadError, PendingPage } from "@/components/app/route-states"
import { RowActionDialog } from "@/features/supervisors/row-action-dialog"
import { SupervisorsTable } from "@/features/supervisors/supervisors-table"
import { useMarkFacultySeen } from "@/features/supervisors/supervisors.mutations"
import {
  adminInstituteQuery,
  supervisorsQuery,
} from "@/features/supervisors/supervisors.queries"
import type { RowAction } from "@/features/supervisors/supervisors-table"
import type { SupervisorRow } from "@/features/supervisors/supervisors.queries"

export const Route = createFileRoute("/_app/admin/supervisors")({
  staticData: { crumbs: ["Supervisors"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(supervisorsQuery(context.instituteId)),
  head: () => ({ meta: [{ title: "Supervisors · Research Hub" }] }),
  component: Supervisors,
  pendingComponent: SupervisorsPending,
})

function Head({ code }: { code: string }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Supervisors</h1>
        <p>
          Faculty who registered for <SkelText>{code}</SkelText>. Students can
          choose anyone active. Deactivate an account you do not recognise.
        </p>
      </div>
    </div>
  )
}

const SAMPLE_ROWS: Array<SupervisorRow> = [
  SAMPLE.supervisor,
  "Dr. Imran Ullah",
  "Dr. Saima Gul",
  "Dr. Asad Khan",
].map((name, i) => ({
  userId: `sample-${i}`,
  name,
  designation: "Assistant Professor",
  cnic: "1730112345671",
  mobile: "03339182736",
  registeredAt: new Date(2026, 11, 5),
  isNew: false,
  active: true,
  lastSignInAt: null,
  waitingRequests: 0,
}))

function SupervisorsPending() {
  return (
    <PendingPage>
      <SupervisorsView code="IPMR" rows={SAMPLE_ROWS} search="" />
    </PendingPage>
  )
}

function Supervisors() {
  const { instituteId } = Route.useRouteContext()
  const { data: inst } = useSuspenseQuery(adminInstituteQuery(instituteId))
  const [search, setSearch] = useState("")
  const {
    data: rows = [],
    isPlaceholderData,
    isError,
    refetch,
  } = useQuery({
    ...supervisorsQuery(instituteId, search),
    placeholderData: keepPreviousData,
  })
  return (
    <SupervisorsView
      code={inst.code}
      rows={rows}
      search={search}
      onSearch={setSearch}
      busy={isPlaceholderData}
      failed={isError}
      onRetry={() => void refetch()}
    />
  )
}

function SupervisorsView({
  code,
  rows,
  search,
  onSearch,
  busy,
  failed,
  onRetry,
}: {
  code: string
  rows: Array<SupervisorRow>
  search: string
  onSearch?: (q: string) => void
  /** The rows belong to the previous search; the new ones are loading. */
  busy?: boolean
  failed?: boolean
  onRetry?: () => void
}) {
  const markSeen = useMarkFacultySeen()
  const fresh = rows.filter((r) => r.isNew).length
  const [rowAction, setRowAction] = useState<{
    action: RowAction
    row: SupervisorRow
  } | null>(null)

  return (
    <>
      <Head code={code} />
      {fresh ? (
        <Notice
          tone="info"
          title={`${fresh} new ${fresh === 1 ? "faculty member" : "faculty members"} to check`}
        >
          Check each name, CNIC and mobile against your staff records, then mark
          them checked. Deactivate anyone who is not on your faculty.
        </Notice>
      ) : null}
      {rows.length || search ? (
        <>
          <div className="acc-tools">
            <span className="acc-count">
              <SkelText>
                {rows.length} {rows.length === 1 ? "supervisor" : "supervisors"}
              </SkelText>
            </span>
            <SearchBar
              size="md"
              label="Search supervisors"
              placeholder="Search supervisors"
              value={search}
              onSearch={onSearch}
            />
          </div>
          {failed ? (
            <LoadError what="The supervisor list" onRetry={() => onRetry?.()} />
          ) : rows.length ? (
            <div className="rh-busy" aria-busy={busy}>
              <SupervisorsTable
                rows={rows}
                onAction={(action, row) => setRowAction({ action, row })}
                onChecked={(row) => markSeen.mutate({ userId: row.userId })}
              />
            </div>
          ) : (
            <EmptyState
              icon="search"
              title="No supervisor matches"
              body="Try part of the name or email."
            />
          )}
        </>
      ) : (
        <EmptyState
          icon="users"
          title="No supervisors yet"
          body="Faculty register themselves on Research Hub and choose your institute. They show here at once, and students can choose them."
        />
      )}
      {rowAction && (
        <RowActionDialog {...rowAction} onClose={() => setRowAction(null)} />
      )}
    </>
  )
}
