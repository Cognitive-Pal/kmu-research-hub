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
  // A missing note shows under the note; a failed request above the buttons.
  const [error, setError] = useState<{ note?: string; form?: string }>({})
  const [done, setDone] = useState<Decision | null>(null)
  const review = useReviewRequest()
  const deciding = review.isPending ? review.variables.decision : null

  async function decide(decision: Decision) {
    setError({})
    if (decision !== "approve" && !note.trim())
      return setError({
        note:
          decision === "decline"
            ? "Write a note saying why you decline."
            : "Write a note saying what to change.",
      })
    try {
      await review.mutateAsync({ id, decision, note: note.trim() || undefined })
      setDone(decision)
    } catch (err) {
      if (isAppError(err) && err.issues.note)
        return setError({ note: err.issues.note })
      setError({
        form: isAppError(err)
          ? err.message
          : "Something went wrong. Try again.",
      })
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
        optional
        hint="Write one to ask for changes or to decline. Sent with your decision."
        error={error.note}
      >
        <TextArea
          id="note"
          rows={3}
          value={note}
          invalid={Boolean(error.note)}
          aria-describedby={error.note ? "note-err" : "note-hint"}
          onChange={(e) => {
            setNote(e.target.value)
            setError({})
          }}
        />
      </Field>
      {error.form ? <Notice tone="blocked">{error.form}</Notice> : null}
      <div className="decide">
        <Button
          onClick={() => void decide("decline")}
          loading={deciding === "decline"}
          disabled={review.isPending}
        >
          Decline
        </Button>
        <Button
          onClick={() => void decide("changes")}
          loading={deciding === "changes"}
          disabled={review.isPending}
        >
          Ask for changes
        </Button>
        <Button
          variant="primary"
          icon="check"
          loading={deciding === "approve"}
          disabled={review.isPending}
          onClick={() => void decide("approve")}
        >
          Approve and invite {focalName}
        </Button>
      </div>
    </>
  )
}
