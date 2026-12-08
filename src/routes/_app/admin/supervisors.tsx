import { createFileRoute } from "@tanstack/react-router"
import {
  keepPreviousData,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  EmptyState,
  Notice,
  SearchBar,
  SkelText,
} from "@/components/rh"
import { LoadError, PendingPage } from "@/components/app/route-states"
import { AddSupervisorDialog } from "@/features/supervisors/add-supervisor-dialog"
import { ImportFacultyDialog } from "@/features/supervisors/import-faculty-dialog"
import { RowActionDialog } from "@/features/supervisors/row-action-dialog"
import {
  SupervisorsTable,
  SupervisorsTableSkeleton,
  isLate,
} from "@/features/supervisors/supervisors-table"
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

function Head({
  code,
  onImport,
  onAdd,
}: {
  code?: string
  onImport?: () => void
  onAdd?: () => void
}) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Supervisors</h1>
        <p>
          Everyone students can choose as a supervisor at{" "}
          {code ?? <SkelText>IPMR</SkelText>}.
        </p>
      </div>
      <div className="acc-head-actions">
        <Button icon="upload" onClick={onImport}>
          Import faculty list
        </Button>
        <Button variant="primary" icon="plus" onClick={onAdd}>
          Add supervisor
        </Button>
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
  const [dialog, setDialog] = useState<"add" | "import" | null>(null)
  const [rowAction, setRowAction] = useState<{
    action: RowAction
    row: SupervisorRow
  } | null>(null)
  const openAdd = () => setDialog("add")
  const openImport = () => setDialog("import")

  return (
    <>
      <Head code={inst.code} onImport={openImport} onAdd={openAdd} />
      {rows.filter(isLate).map((r) => (
        <Notice
          key={r.userId}
          tone="review"
          title={`${r.name} has ${r.waitingRequests} student requests but has not signed in yet`}
        >
          Make a new sign-in slip, or remind them in person. Students see that
          their request is still waiting.
        </Notice>
      ))}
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
          body="Add them one at a time or import the faculty list. Students can choose a supervisor as soon as they are added."
          action={
            <Button variant="primary" icon="plus" onClick={openAdd}>
              Add supervisor
            </Button>
          }
        />
      )}
      <AddSupervisorDialog
        open={dialog === "add"}
        onOpenChange={(o) => setDialog(o ? "add" : null)}
        institute={inst}
      />
      <ImportFacultyDialog
        open={dialog === "import"}
        onOpenChange={(o) => setDialog(o ? "import" : null)}
        instituteId={instituteId}
      />
      {rowAction && (
        <RowActionDialog {...rowAction} onClose={() => setRowAction(null)} />
      )}
    </>
  )
}
