import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  AvatarStack,
  Button,
  Notice,
  Panel,
  Person,
  SkelFill,
  SkelText,
  StatusBadge,
} from "@/components/rh"
import { TextDialog } from "@/components/app/text-dialog"
import { formatListDate } from "@/domain/dates"
import { isAppError } from "@/lib/app-error"
import { CaseSummary, CaseSummarySkeleton } from "./case-summary"
import { ConfirmStudentDialog } from "./confirm-student-dialog"
import { useAcceptRequest, useDeclineRequest } from "./supervision.mutations"
import { placesQuery, requestDetailQuery } from "./supervision.queries"
import type { BandRules } from "@/components/rh"
import type { RequestDetail } from "./supervision.queries"

type Member = RequestDetail["members"][number]

/** The whole case on the right, the decision at the bottom. */
/** A waiting request from one student while it loads, the usual case. */
export function RequestPanelSkeleton() {
  return (
    <Panel className="sv-detail" flush>
      <div className="rh-panel__body">
        <CaseSummarySkeleton
          badge={
            <SkelFill>
              <StatusBadge status="pending">Not confirmed yet</StatusBadge>
            </SkelFill>
          }
        />
        <div className="sv-confirm">
          <SkelFill block>
            <Notice
              tone="review"
              title="Is Ayesha Khan your student?"
              action={
                <Button size="sm" icon="shield">
                  Confirm student
                </Button>
              }
            >
              Check their details and student card before you accept.
            </Notice>
          </SkelFill>
        </div>
      </div>
      <div className="sv-foot">
        <p>
          <SkelText>Confirm the student first, then accept.</SkelText>
        </p>
        <div>
          <Button>Decline</Button>
          <Button variant="primary" icon="check" disabled>
            Accept student
          </Button>
        </div>
      </div>
    </Panel>
  )
}

export function RequestPanel({
  requestId,
  rules,
}: {
  requestId: string
  rules: BandRules
}) {
  const { data: d } = useSuspenseQuery(requestDetailQuery(requestId))
  const { data: places } = useSuspenseQuery(placesQuery)
  const accept = useAcceptRequest()
  const decline = useDeclineRequest()
  const [confirming, setConfirming] = useState<Member | null>(null)
  const [declining, setDeclining] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = d.request.status === "pending"
  const group = d.members.length > 1
  const confirmed = d.members.filter((m) => m.confirmedAt).length
  const allConfirmed = confirmed === d.members.length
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
        {group ? (
          <GroupSummary
            detail={d}
            pending={pending}
            onConfirm={setConfirming}
          />
        ) : null}
        <CaseSummary
          file={d}
          rules={rules}
          sub={`${group ? `Lead of a group of ${d.members.length} · ` : ""}Requested ${formatListDate(d.request.createdAt)}`}
          badge={
            // A group shows its confirmed count in the summary above.
            !group && (pending || allConfirmed) ? (
              <StatusBadge status={allConfirmed ? "verified" : "pending"}>
                {allConfirmed ? "Confirmed by you" : "Not confirmed yet"}
              </StatusBadge>
            ) : undefined
          }
        />
        {pending ? (
          group ? null : (
            <SingleConfirm member={d.members[0]!} onConfirm={setConfirming} />
          )
        ) : (
          <Notice tone={d.request.status === "accepted" ? "success" : "info"}>
            {d.request.status === "accepted"
              ? `You accepted ${group ? "this group" : first}. Review the title under Titles to review.`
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
            {!allConfirmed
              ? group
                ? `Confirm every student first: ${confirmed} of ${d.members.length} confirmed.`
                : "Confirm the student first, then accept."
              : group
                ? `Uses 1 of your ${places.places} places. All ${d.members.length} are notified.`
                : `Accepting adds ${first} to My students. You review the title next.`}
          </p>
          <div>
            <Button onClick={() => setDeclining(true)}>Decline</Button>
            <Button
              variant="primary"
              icon="check"
              disabled={!allConfirmed}
              loading={accept.isPending}
              onClick={onAccept}
            >
              {group ? "Accept group" : "Accept student"}
            </Button>
          </div>
        </div>
      ) : null}
      {confirming ? (
        <ConfirmStudentDialog
          open
          onOpenChange={(o) => (o ? null : setConfirming(null))}
          requestId={requestId}
          student={confirming}
        />
      ) : null}
      <TextDialog
        open={declining}
        onOpenChange={setDeclining}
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

function SingleConfirm({
  member: m,
  onConfirm,
}: {
  member: Member
  onConfirm: (m: Member) => void
}) {
  return (
    <div className="sv-confirm">
      {m.confirmedAt ? (
        <p className="sv-confirm__done">
          {m.name}: confirmed by you on {formatListDate(m.confirmedAt)}
        </p>
      ) : (
        <Notice
          tone="review"
          title={`Is ${m.name} your student?`}
          action={
            <Button size="sm" icon="shield" onClick={() => onConfirm(m)}>
              Confirm student
            </Button>
          }
        >
          Check their details and student card before you accept.
        </Notice>
      )}
    </div>
  )
}

/**
 * The group at a glance first: confirmed count, programs, batches and who mixes them.
 * The full list folds away once everyone is confirmed.
 */
function GroupSummary({
  detail: d,
  pending,
  onConfirm,
}: {
  detail: RequestDetail
  pending: boolean
  onConfirm: (m: Member) => void
}) {
  const confirmed = d.members.filter((m) => m.confirmedAt).length
  const [open, setOpen] = useState(pending && confirmed < d.members.length)
  const count = (values: Array<string | null>) => {
    const by = new Map<string, number>()
    for (const v of values) if (v) by.set(v, (by.get(v) ?? 0) + 1)
    return [...by]
  }
  const programs = count(d.members.map((m) => m.programCode ?? m.program))
  const batches = count(d.members.map((m) => m.batch))
  return (
    <section className="group-sum" aria-label={`Group of ${d.members.length}`}>
      <h3>Group of {d.members.length}</h3>
      <div className="mix">
        <div>
          <b>
            {confirmed} of {d.members.length}
          </b>
          <span>confirmed, all joined</span>
        </div>
        <div>
          <b>
            {programs.length} {programs.length === 1 ? "program" : "programs"}
          </b>
          <span>{programs.map(([p, n]) => `${p} ${n}`).join(" · ")}</span>
        </div>
        <div>
          <b>
            {batches.length} {batches.length === 1 ? "batch" : "batches"}
          </b>
          <span>{batches.map(([b]) => b).join(" · ")}</span>
        </div>
      </div>
      {d.group.mixNote ? (
        <Notice tone="info" title={d.group.mixNote.title}>
          {d.group.mixNote.body}
        </Notice>
      ) : null}
      <div className="team-line">
        <AvatarStack names={d.group.memberNames} max={5} />
        <Button
          variant="link"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Hide the list" : `See all ${d.members.length} students`}
        </Button>
      </div>
      {open ? (
        <ul className="members" aria-label="Students in this group">
          {d.members.map((m) => (
            <li key={m.id}>
              <Person
                name={m.name}
                sub={[
                  m.lead ? "Lead" : null,
                  m.programCode ?? m.program,
                  m.batch,
                  m.enrollmentNo,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
              {m.confirmedAt ? (
                <StatusBadge status="verified">Confirmed by you</StatusBadge>
              ) : pending ? (
                <Button size="sm" icon="shield" onClick={() => onConfirm(m)}>
                  Confirm
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
