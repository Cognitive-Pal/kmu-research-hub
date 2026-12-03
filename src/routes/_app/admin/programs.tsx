import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  DataTable,
  EmptyState,
  Icon,
  Notice,
  StatusBadge,
} from "@/components/rh"
import { PROGRAM_LEVEL_LABELS } from "@/domain/students"
import { ProgramDialog } from "@/features/institutes/program-dialog"
import { programsQuery } from "@/features/institutes/setup.queries"
import type { ProgramRow } from "@/features/institutes/setup.queries"

export const Route = createFileRoute("/_app/admin/programs")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(programsQuery(context.instituteId)),
  head: () => ({ meta: [{ title: "Programs · Research Hub" }] }),
  component: Programs,
})

const COLUMNS = [
  { key: "n", label: "Program" },
  { key: "c", label: "Code", width: 120 },
  { key: "l", label: "Level", width: 160 },
  { key: "a", label: "Students can choose", width: 180 },
  { key: "e", label: "", width: 90 },
]

function Programs() {
  const { instituteId } = Route.useRouteContext()
  const { data: rows } = useSuspenseQuery(programsQuery(instituteId))
  const [editing, setEditing] = useState<ProgramRow | "new" | null>(null)
  const add = () => setEditing("new")

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Programs</h1>
          <p>Programs whose students write a thesis here.</p>
        </div>
        <Button variant="primary" icon="plus" onClick={add}>
          Add a program
        </Button>
      </div>
      {rows.length ? (
        <DataTable
          columns={COLUMNS}
          rows={rows.map((p) => ({
            key: p.id,
            n: p.name,
            c: (
              <span className="code">
                {p.code}{" "}
                {p.codeLocked && (
                  <Icon name="lock" size={14} title="Code locked" />
                )}
              </span>
            ),
            l: PROGRAM_LEVEL_LABELS[p.level],
            a: p.active ? (
              <StatusBadge status="accepted">Active</StatusBadge>
            ) : (
              <StatusBadge status="declined">Not active</StatusBadge>
            ),
            e: (
              <Button size="sm" variant="quiet" onClick={() => setEditing(p)}>
                Edit
              </Button>
            ),
          }))}
        />
      ) : (
        <EmptyState
          icon="cap"
          title="No programs yet"
          body="Add each program whose students write a thesis. Its code goes in every Research ID."
          action={
            <Button variant="primary" icon="plus" onClick={add}>
              Add a program
            </Button>
          }
        />
      )}
      <Notice
        tone="info"
        icon="lock"
        title="Codes lock once a Research ID uses them."
      >
        You can rename a program at any time. Its code stays the same once a
        Research ID has used it, so old IDs stay valid.
      </Notice>
      {editing && (
        <ProgramDialog
          instituteId={instituteId}
          program={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
