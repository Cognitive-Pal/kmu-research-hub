import { useNavigate } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Checkbox,
  Field,
  Notice,
  Panel,
  ResearchId,
  TextArea,
} from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { TextDialog } from "@/components/app/text-dialog"
import { CaseSummary, CaseSummarySkeleton } from "./case-summary"
import {
  useApproveTitle,
  useAskRevision,
  useRejectTitle,
} from "./supervision.mutations"
import { reviewDetailQuery } from "./supervision.queries"
import type { BandRules } from "@/components/rh"

/** Approve the title (with explicit permission when it is blocked), ask for a revision, or reject. */
/** A title waiting for approval while it loads, the usual case. */
export function ReviewPanelSkeleton() {
  return (
    <Panel className="sv-detail" flush>
      <div className="rh-panel__body">
        <CaseSummarySkeleton sub="DPT" />
      </div>
      <div className="sv-foot">
        <p>Approving issues the permanent Research ID.</p>
        <div>
          <Button variant="quiet">Reject</Button>
          <Button>Ask for revision</Button>
          <Button variant="primary" icon="check">
            Approve title
          </Button>
        </div>
      </div>
    </Panel>
  )
}

export function ReviewPanel({
  researchId,
  rules,
}: {
  researchId: string
  rules: BandRules
}) {
  const { data: d } = useSuspenseQuery(reviewDetailQuery(researchId))
  const navigate = useNavigate()
  const approve = useApproveTitle()
  const revise = useAskRevision()
  const reject = useRejectTitle()
  const [dialog, setDialog] = useState<"revision" | "reject" | null>(null)
  const [allow, setAllow] = useState(false)
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const r = d.research
  const blocked = d.check?.band === "blocked"
  const first = d.student.name.split(" ")[0]

  async function onApprove() {
    setErrors({})
    try {
      await approve.mutateAsync({
        researchId,
        ...(blocked ? { allowBlocked: allow, permissionReason: reason } : {}),
      })
      await navigate({ to: "/supervisor/students" })
    } catch (err) {
      setErrors(
        isAppError(err)
          ? { _: err.message, ...err.issues }
          : { _: "Something went wrong. Try again." }
      )
    }
  }

  return (
    <Panel className="sv-detail" flush>
      <div className="rh-panel__body">
        <CaseSummary file={d} rules={rules} sub={d.student.programCode ?? ""} />
        {r.stage === "revision" ? (
          <Notice tone="info" title={`Waiting for ${first} to revise`}>
            {r.revisionNote}
          </Notice>
        ) : null}
        {r.researchCode ? (
          <ResearchId value={r.researchCode} size="lg" />
        ) : null}
        {r.stage === "accepted" && blocked ? (
          <div className="sv-permission">
            <Checkbox
              label="I allow this title despite the similarity"
              checked={allow}
              onChange={setAllow}
            />
            <Field
              label="Reason"
              htmlFor="permission-reason"
              hint="What makes this study different, for example the population or the method. Kept with the record."
              error={errors.permissionReason}
            >
              <TextArea
                id="permission-reason"
                rows={3}
                value={reason}
                disabled={!allow}
                invalid={Boolean(errors.permissionReason)}
                aria-describedby={
                  errors.permissionReason
                    ? "permission-reason-err"
                    : "permission-reason-hint"
                }
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </div>
        ) : null}
        {errors._ && !errors.permissionReason ? (
          <Notice tone="blocked">{errors._}</Notice>
        ) : null}
      </div>
      {r.stage === "accepted" ? (
        <div className="sv-foot">
          <p>Approving issues the permanent Research ID.</p>
          <div>
            <Button variant="quiet" onClick={() => setDialog("reject")}>
              Reject
            </Button>
            <Button onClick={() => setDialog("revision")}>
              Ask for revision
            </Button>
            <Button
              variant="primary"
              icon="check"
              disabled={blocked && !allow}
              loading={approve.isPending}
              onClick={onApprove}
            >
              Approve title
            </Button>
          </div>
        </div>
      ) : null}
      <TextDialog
        open={dialog === "revision"}
        onOpenChange={(o) => setDialog(o ? "revision" : null)}
        title="Ask for a revision"
        intro={`${first} edits the title, runs the check again and sends it back to you.`}
        label="What should change"
        go="Ask for revision"
        field="note"
        onSubmit={(note) => revise.mutateAsync({ researchId, note })}
      />
      <TextDialog
        open={dialog === "reject"}
        onOpenChange={(o) => setDialog(o ? "reject" : null)}
        title="Reject this title"
        intro={`The research closes and ${first} can start a new one. They see your reason.`}
        label="Reason"
        go="Reject title"
        danger
        field="note"
        onSubmit={(note) => reject.mutateAsync({ researchId, note })}
      />
    </Panel>
  )
}
