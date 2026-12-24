import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, DataTable, EmptyState, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { formatListDate } from "@/domain/dates"
import { archiveImportsQuery } from "@/features/archive/archive.queries"
import type { archiveImportsFn } from "@/features/archive/archive.functions"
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

type ImportRow = Pick<
  Awaited<ReturnType<typeof archiveImportsFn>>[number],
  "id" | "fileName" | "rowCount" | "importedCount" | "status" | "undoUntil"
>

/** Two finished imports that can still be undone. */
const sampleImports = (): Array<ImportRow> =>
  [0, 1].map((i) => ({
    id: `sample-${i}`,
    fileName: "ipmr-theses-2015-2025.xlsx",
    rowCount: 1284,
    importedCount: 1284,
    status: "done",
    undoUntil: new Date(Date.now() + 86_400_000),
  }))

function ArchivePending() {
  return (
    <PendingPage>
      <ArchiveView imports={sampleImports()} />
    </PendingPage>
  )
}

function Archive() {
  const { instituteId } = Route.useRouteContext()
  const { data: imports } = useSuspenseQuery(archiveImportsQuery(instituteId))
  return <ArchiveView imports={imports} />
}

function ArchiveView({ imports }: { imports: Array<ImportRow> }) {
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
                <SkelText>{i.fileName}</SkelText>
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
