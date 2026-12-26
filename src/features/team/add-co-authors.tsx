import { useState } from "react"
import { Button, Notice, Panel } from "@/components/rh"
import { formError } from "@/lib/form-error"
import { CoAuthorsField } from "./co-authors-field"
import { useInviteCoAuthors } from "./team.mutations"
import type { FoundStudent, TeamView } from "./team.queries"

/** Find students by registration number or full CNIC, then invite the ones picked. */
export function AddCoAuthors({ team }: { team: TeamView }) {
  const invite = useInviteCoAuthors()
  const [chosen, setChosen] = useState<Array<FoundStudent>>([])
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function onInvite() {
    setError(null)
    try {
      const r = await invite.mutateAsync({
        researchId: team.researchId,
        userIds: chosen.map((s) => s.userId),
      })
      setDone(
        [
          r.invited ? `${r.invited} invited` : null,
          r.awaitingAdmins
            ? `${r.awaitingAdmins} waiting for both institute admins`
            : null,
        ]
          .filter(Boolean)
          .join(", ") + "."
      )
      setChosen([])
    } catch (err) {
      const { issues, notice } = formError(err)
      setError(Object.values(issues)[0] ?? notice)
    }
  }

  return (
    <Panel title="Add co-authors">
      <div className="invite-form">
        <CoAuthorsField
          researchId={team.researchId}
          placesLeft={team.maxStudents - team.placesUsed}
          chosen={chosen}
          onChange={(next) => {
            setChosen(next)
            setDone(null)
            setError(null)
          }}
          hint="Search by registration number or full 13-digit CNIC."
        />
        {error ? <Notice tone="blocked">{error}</Notice> : null}
        {done ? <Notice tone="success">{done}</Notice> : null}
        {chosen.length ? (
          <Button
            variant="primary"
            loading={invite.isPending}
            onClick={onInvite}
          >
            {chosen.length === 1
              ? `Invite ${chosen[0]!.name}`
              : `Invite ${chosen.length} students`}
          </Button>
        ) : null}
      </div>
    </Panel>
  )
}
