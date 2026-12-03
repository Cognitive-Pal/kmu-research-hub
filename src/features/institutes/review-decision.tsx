import { useState } from "react"
import { Button, Field, Notice, TextArea } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { useReviewRequest } from "./institutes.mutations"

type Decision = "approve" | "changes" | "decline"
const DONE: Record<Decision, string> = {
  approve: "Approved. The focal person has an invitation to set up.",
  changes: "Sent. The focal person has a link to update the request.",
  decline: "Declined. The focal person has the reason by email.",
}

/** Approve, ask for changes or decline, with a note that goes to the institute. */
export function ReviewDecision({
  id,
  focalName,
  awaitingChanges,
}: {
  id: string
  focalName: string
  awaitingChanges: boolean
}) {
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<Decision | null>(null)
  const review = useReviewRequest()

  async function decide(decision: Decision) {
    setError(null)
    if (decision !== "approve" && !note.trim())
      return setError("Write a note for the institute.")
    try {
      await review.mutateAsync({ id, decision, note: note.trim() || undefined })
      setDone(decision)
    } catch (err) {
      setError(isAppError(err) ? err.message : "Something went wrong.")
    }
  }

  if (done && done !== "changes")
    return <Notice tone="success">{DONE[done]}</Notice>
  return (
    <>
      {(done === "changes" || awaitingChanges) && (
        <Notice tone="review" title="Waiting for the institute">
          {done
            ? DONE.changes
            : "KMU asked for changes. The link is still open."}
        </Notice>
      )}
      <Field
        label="Note to the institute"
        htmlFor="note"
        hint="Needed to ask for changes or decline. Sent with your decision."
        error={error}
      >
        <TextArea
          id="note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <div className="decide">
        <Button
          onClick={() => void decide("decline")}
          disabled={review.isPending}
        >
          Decline
        </Button>
        <Button
          onClick={() => void decide("changes")}
          disabled={review.isPending}
        >
          Ask for changes
        </Button>
        <Button
          variant="primary"
          icon="check"
          loading={review.isPending}
          onClick={() => void decide("approve")}
        >
          Approve and invite {focalName}
        </Button>
      </div>
    </>
  )
}
