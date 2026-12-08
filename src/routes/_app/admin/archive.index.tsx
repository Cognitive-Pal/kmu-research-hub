import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, DataTable, EmptyState, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { formatListDate } from "@/domain/dates"
import { archiveImportsQuery } from "@/features/archive/archive.queries"
import type { ReactNode } from "react"

export const Route = createFileRoute("/_app/admin/archive/")({
  staticData: { crumbs: ["Archive", "Past theses"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(
      archiveImportsQuery(context.instituteId)
    ),
  head: () => ({ meta: [{ title: "Archive · Research Hub" }] }),
  component: Archive,
  pendingComponent: ArchivePending,
})

const COLUMNS = [
  { key: "file", label: "File" },
  { key: "rows", label: "Rows", numeric: true, width: 90 },
  { key: "added", label: "Added", numeric: true, width: 90 },
  { key: "status", label: "Status", width: 120 },
  { key: "undo", label: "Can be undone until", width: 190 },
]
const STATUS = { importing: "Stopped", done: "Imported", undone: "Undone" }
const n = (x: number) => x.toLocaleString("en-US")

function ImportButton() {
  return (
    <Button variant="primary" icon="upload" link={{ to: "/admin/archive/new" }}>
      Import past theses
    </Button>
  )
}

function Head({ children }: { children?: ReactNode }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Archive</h1>
        <p>Past theses in the library. New titles are checked against them.</p>
      </div>
      {children}
    </div>
  )
}

function ArchivePending() {
  return (
    <PendingPage>
      <Head>
        <ImportButton />
      </Head>
      <DataTable
        columns={COLUMNS}
        rows={["a", "b"].map((key) => ({
          key,
          file: <SkelText>ipmr-theses-2015-2025.xlsx</SkelText>,
          rows: <SkelText>1,284</SkelText>,
          added: <SkelText>1,284</SkelText>,
          status: <SkelText>Imported</SkelText>,
          undo: <SkelText>12 Dec 2026</SkelText>,
        }))}
      />
    </PendingPage>
  )
}

function Archive() {
  const { instituteId } = Route.useRouteContext()
  const { data: imports } = useSuspenseQuery(archiveImportsQuery(instituteId))
  const now = new Date()
  const importButton = <ImportButton />
  return (
    <>
      <Head>{imports.length ? importButton : null}</Head>
      {imports.length ? (
        <DataTable
          columns={COLUMNS}
          rows={imports.map((i) => ({
            key: i.id,
            file: (
              <Link to="/admin/archive/$importId" params={{ importId: i.id }}>
                {i.fileName}
              </Link>
            ),
            rows: n(i.rowCount),
            added: n(i.importedCount),
            status: STATUS[i.status],
            undo:
              i.status === "done" && i.undoUntil && i.undoUntil > now
                ? formatListDate(i.undoUntil)
                : "—",
          }))}
        />
      ) : (
        <EmptyState
          icon="library"
          title="No past theses yet"
          body="Import your institute's old theses from Excel so new titles are checked against them."
          action={importButton}
        />
      )}
    </>
  )
}
