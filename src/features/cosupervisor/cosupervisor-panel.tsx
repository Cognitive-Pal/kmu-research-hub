import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Notice,
  Panel,
  Person,
  SkeletonLines,
  StatusBadge,
} from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { isAppError } from "@/lib/app-error"
import { AddCoSupervisorDialog } from "./add-cosupervisor-dialog"
import { useRemoveCoSupervisor } from "./cosupervisor.mutations"
import { coSupervisorPanelQuery } from "./cosupervisor.queries"

/** The main supervisor's view of the co-supervisor: add one, see the pending request, or remove. */
export function CoSupervisorPanel({
  researchId,
  studentName,
}: {
  researchId: string
  studentName: string
}) {
  const { data: p } = useQuery(coSupervisorPanelQuery(researchId))
  const remove = useRemoveCoSupervisor()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!p)
    return (
      <Panel title="Co-supervisor">
        <SkeletonLines lines={2} />
      </Panel>
    )

  async function onRemove() {
    setError(null)
    try {
      await remove.mutateAsync({ researchId })
    } catch (err) {
      setError(isAppError(err) ? err.message : "Something went wrong.")
    }
  }

  return (
    <Panel title="Co-supervisor">
      {p.coSupervisor ? (
        <div className="team-line team-line--split">
          <Person name={p.coSupervisor.name} sub={p.coSupervisor.sub} />
          {p.canChange ? (
            <Button size="sm" loading={remove.isPending} onClick={onRemove}>
              Remove
            </Button>
          ) : null}
        </div>
      ) : p.pending ? (
        <div className="stack">
          <Person
            name={p.pending.name}
            sub={`Co-supervisor · ${p.pending.organisation}`}
          />
          <StatusBadge status="pending">
            Waiting for admin approval since {formatListDate(p.pending.since)}
          </StatusBadge>
        </div>
      ) : (
        <div className="cosup-empty">
          <p className="muted-s">
            Add one co-supervisor who brings expertise you do not have. They
            read the research and comment; decisions stay with you.
          </p>
          {p.canChange ? (
            <Button size="sm" icon="plus" onClick={() => setAdding(true)}>
              Add a co-supervisor
            </Button>
          ) : null}
        </div>
      )}
      {error ? <Notice tone="blocked">{error}</Notice> : null}
      <AddCoSupervisorDialog
        open={adding}
        onOpenChange={setAdding}
        researchId={researchId}
        studentName={studentName}
      />
    </Panel>
  )
}
