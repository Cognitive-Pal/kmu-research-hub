import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Notice, Panel, StatusBadge } from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { isAppError } from "@/lib/app-error"
import { CaseSummary } from "./case-summary"
import { ConfirmStudentDialog } from "./confirm-student-dialog"
import { TextDialog } from "./text-dialog"
import { useAcceptRequest, useDeclineRequest } from "./supervision.mutations"
import { requestDetailQuery } from "./supervision.queries"
import type { BandRules } from "@/components/rh"

/** The whole case on the right, the decision at the bottom. */
export function RequestPanel({
  requestId,
  rules,
}: {
  requestId: string
  rules: BandRules
}) {
  const { data: d } = useSuspenseQuery(requestDetailQuery(requestId))
  const accept = useAcceptRequest()
  const decline = useDeclineRequest()
  const [dialog, setDialog] = useState<"confirm" | "decline" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pending = d.request.status === "pending"
  const allConfirmed = d.toConfirm.every((c) => c.confirmedAt)
  const first = d.student.name.split(" ")[0]

  async function onAccept() {
    setError(null)
    try {
      await accept.mutateAsync({ requestId })
    } catch (err) {
      setError(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }

  return (
    <Panel className="sv-detail" flush>
      <div className="rh-panel__body">
        <CaseSummary
          file={d}
          rules={rules}
          sub={`Requested ${formatListDate(d.request.createdAt)}`}
          badge={
            pending || allConfirmed ? (
              <StatusBadge status={allConfirmed ? "verified" : "pending"}>
                {allConfirmed ? "Confirmed by you" : "Not confirmed yet"}
              </StatusBadge>
            ) : undefined
          }
        />
        {pending ? (
          <div className="sv-confirm">
            {d.toConfirm.map((c) =>
              c.confirmedAt ? (
                <p key={c.studentId} className="sv-confirm__done">
                  {c.name}: confirmed by you on {formatListDate(c.confirmedAt)}
                </p>
              ) : (
                <Notice
                  key={c.studentId}
                  tone="review"
                  title={`Is ${c.name} your student?`}
                  action={
                    <Button
                      size="sm"
                      icon="shield"
                      onClick={() => setDialog("confirm")}
                    >
                      Confirm student
                    </Button>
                  }
                >
                  Check their details and student card before you accept.
                </Notice>
              )
            )}
          </div>
        ) : (
          <Notice tone={d.request.status === "accepted" ? "success" : "info"}>
            {d.request.status === "accepted"
              ? `You accepted ${first}. Review the title under Titles to review.`
              : d.request.status === "declined"
                ? `You declined this request: ${d.request.declineReason ?? ""}`
                : "The student withdrew this request."}
          </Notice>
        )}
        {error ? <Notice tone="blocked">{error}</Notice> : null}
      </div>
      {pending ? (
        <div className="sv-foot">
          <p>
            {allConfirmed
              ? `Accepting adds ${first} to My students. You review the title next.`
              : "Confirm the student first, then accept."}
          </p>
          <div>
            <Button onClick={() => setDialog("decline")}>Decline</Button>
            <Button
              variant="primary"
              icon="check"
              disabled={!allConfirmed}
              loading={accept.isPending}
              onClick={onAccept}
            >
              Accept student
            </Button>
          </div>
        </div>
      ) : null}
      <ConfirmStudentDialog
        open={dialog === "confirm"}
        onOpenChange={(o) => setDialog(o ? "confirm" : null)}
        requestId={requestId}
        student={d.student}
      />
      <TextDialog
        open={dialog === "decline"}
        onOpenChange={(o) => setDialog(o ? "decline" : null)}
        title={`Decline ${d.student.name}'s request`}
        intro="The research goes back to the student as a draft and they can choose another supervisor. They see your reason."
        label="Reason"
        go="Decline request"
        danger
        field="reason"
        suggestion="I could not confirm you are my student."
        onSubmit={(reason) => decline.mutateAsync({ requestId, reason })}
      />
    </Panel>
  )
}
