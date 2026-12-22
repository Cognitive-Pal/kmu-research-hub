import { createFileRoute } from "@tanstack/react-router"
import {
  keepPreviousData,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { useState } from "react"
import { EmptyState, Notice, SearchBar, SkelText } from "@/components/rh"
import { LoadError, PendingPage } from "@/components/app/route-states"
import { RowActionDialog } from "@/features/supervisors/row-action-dialog"
import {
  SupervisorsTable,
  SupervisorsTableSkeleton,
} from "@/features/supervisors/supervisors-table"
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

function Head({ code }: { code?: string }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Supervisors</h1>
        <p>
          Faculty who registered for {code ?? <SkelText>IPMR</SkelText>}.
          Students can choose anyone active. Deactivate an account you do not
          recognise.
        </p>
      </div>
    </div>
  )
}

function SupervisorsPending() {
  const { instituteId } = Route.useRouteContext()
  const { data: inst } = useQuery(adminInstituteQuery(instituteId))
  return (
    <PendingPage>
      <Head code={inst?.code} />
      <div className="acc-tools">
        <span className="acc-count">
          <SkelText>5 supervisors</SkelText>
        </span>
        <SearchBar
          size="md"
          label="Search supervisors"
          placeholder="Search supervisors"
        />
      </div>
      <SupervisorsTableSkeleton />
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
  const markSeen = useMarkFacultySeen()
  const fresh = rows.filter((r) => r.isNew).length
  const [rowAction, setRowAction] = useState<{
    action: RowAction
    row: SupervisorRow
  } | null>(null)

  return (
    <>
      <Head code={inst.code} />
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
              {rows.length} {rows.length === 1 ? "supervisor" : "supervisors"}
            </span>
            <SearchBar
              size="md"
              label="Search supervisors"
              placeholder="Search supervisors"
              value={search}
              onSearch={setSearch}
            />
          </div>
          {isError ? (
            <LoadError
              what="The supervisor list"
              onRetry={() => void refetch()}
            />
          ) : rows.length ? (
            <div className="rh-busy" aria-busy={isPlaceholderData}>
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
