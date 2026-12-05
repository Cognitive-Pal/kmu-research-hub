import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, DataTable, EmptyState } from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { archiveImportsQuery } from "@/features/archive/archive.queries"

export const Route = createFileRoute("/_app/admin/archive/")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(
      archiveImportsQuery(context.instituteId)
    ),
  head: () => ({ meta: [{ title: "Archive · Research Hub" }] }),
  component: Archive,
})

const STATUS = { importing: "Stopped", done: "Imported", undone: "Undone" }
const n = (x: number) => x.toLocaleString("en-US")

function Archive() {
  const { instituteId } = Route.useRouteContext()
  const { data: imports } = useSuspenseQuery(archiveImportsQuery(instituteId))
  const now = new Date()
  const importButton = (
    <Button variant="primary" icon="upload" link={{ to: "/admin/archive/new" }}>
      Import past theses
    </Button>
  )
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Archive</h1>
          <p>
            Past theses in the library. New titles are checked against them.
          </p>
        </div>
        {imports.length ? importButton : null}
      </div>
      {imports.length ? (
        <DataTable
          columns={[
            { key: "file", label: "File" },
            { key: "rows", label: "Rows", numeric: true, width: 90 },
            { key: "added", label: "Added", numeric: true, width: 90 },
            { key: "status", label: "Status", width: 120 },
            { key: "undo", label: "Can be undone until", width: 190 },
          ]}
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
