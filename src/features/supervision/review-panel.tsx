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
  useInSkeleton,
} from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { TextDialog } from "@/components/app/text-dialog"
import { useFormErrors } from "@/lib/form-errors"
import { CaseSummary } from "./case-summary"
import {
  useApproveTitle,
  useAskRevision,
  useRejectTitle,
} from "./supervision.mutations"
import { sampleCaseFile } from "./supervision-samples"
import { reviewDetailQuery } from "./supervision.queries"
import type { BandRules } from "@/components/rh"
import type { CaseFile } from "./supervision.queries"

type PanelProps = { researchId: string; rules: BandRules }

/** Approve the title (with explicit permission when it is blocked), ask for a revision, or reject. In a skeleton it draws a sample title. */
export function ReviewPanel(props: PanelProps) {
  return useInSkeleton() ? (
    <ReviewPanelView {...props} d={sampleCaseFile()} />
  ) : (
    <LoadedReviewPanel {...props} />
  )
}

function LoadedReviewPanel(props: PanelProps) {
  const { data: d } = useSuspenseQuery(reviewDetailQuery(props.researchId))
  return <ReviewPanelView {...props} d={d} />
}

function ReviewPanelView({
  researchId,
  rules,
  d,
}: PanelProps & { d: CaseFile }) {
  const navigate = useNavigate()
  const approve = useApproveTitle()
  const revise = useAskRevision()
  const reject = useRejectTitle()
  const [dialog, setDialog] = useState<"revision" | "reject" | null>(null)
  const [allow, setAllow] = useState(false)
  const [reason, setReason] = useState("")
  const [errors, setErrors, failWith] = useFormErrors()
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
      failWith(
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
