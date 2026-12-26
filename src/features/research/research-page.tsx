import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  AvatarStack,
  Button,
  Notice,
  Panel,
  ResearchId,
  SkelFill,
  SkelText,
  useInSkeleton,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { SimilarityReport } from "@/components/app/similarity-report"
import { formatListDate } from "@/domain/dates"
import { listNames } from "@/domain/team"
import { TimelinePanel } from "@/features/comments/timeline-panel"
import { isAppError } from "@/lib/app-error"
import { ResearchEditor } from "./research-editor"
import { ResearchJourney } from "./research-journey"
import { SAMPLE_SUPERVISORS, sampleResearchView } from "./research-samples"
import { useWithdrawRequest } from "./research.mutations"
import { myResearchQuery, newResearchOptionsQuery } from "./research.queries"
import { StageBadge } from "./stage-badge"
import { SupervisorPeople } from "./supervisor-people"
import type { ResearchView } from "./research.queries"

export const RESEARCH_NOTIFY = "Your team and supervisors are notified."

/**
 * A student's research page: the editor while it is a draft or under revision, otherwise its
 * status and report, then the activity.
 */
export function ResearchPage({ view }: { view: ResearchView }) {
  const r = view.research
  const editable =
    view.canEdit && (r.stage === "draft" || r.stage === "revision")
  // A page skeleton draws sample supervisors instead of fetching them.
  const skeleton = useInSkeleton()
  const { data: options } = useQuery({
    ...newResearchOptionsQuery,
    enabled: editable && !skeleton,
  })
  const editor = (supervisors: typeof SAMPLE_SUPERVISORS) => (
    <ResearchEditor
      key={`${r.id}-${r.stage}`}
      mode={r.stage === "revision" ? "revision" : "draft"}
      view={view}
      supervisors={supervisors}
      rules={view.rules}
    />
  )
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>{editable ? "Your research idea" : "My research"}</h1>
          <p>
            Started <SkelText>{formatListDate(r.createdAt)}</SkelText>.
          </p>
        </div>
        <StageBadge stage={r.stage} />
      </div>
      <TeamSummary view={view} />
      {!editable ? (
        <Status view={view} />
      ) : options ? (
        editor(options.supervisors)
      ) : (
        <PendingPage>{editor(SAMPLE_SUPERVISORS)}</PendingPage>
      )}
      <TimelinePanel
        researchId={r.id}
        canComment
        notifyNote={RESEARCH_NOTIFY}
      />
    </>
  )
}

/**
 * A student's research page while it loads: the research the home page loaded when it is this
 * one, otherwise a sample. Without an id, the student's own research is assumed.
 */
export function ResearchPageSkeleton({ id }: { id?: string }) {
  const mine = useQueryClient().getQueryData(myResearchQuery.queryKey)
  const known = mine && (!id || mine.research.id === id) ? mine : undefined
  return (
    <PendingPage>
      <ResearchPage view={known ?? sampleResearchView()} />
    </PendingPage>
  )
}

/** Who is on the research: the team, the supervisors, and a way to the team page. */
function TeamSummary({ view }: { view: ResearchView }) {
  const r = view.research
  const names = view.team.map((m) => m.name)
  const manage = view.canEdit && r.stage === "draft"
  if (names.length < 2 && !manage) return null
  return (
    <Panel
      title={names.length > 1 ? `Group of ${names.length}` : "Team"}
      action={
        <Button
          size="sm"
          variant={manage ? "primary" : "secondary"}
          icon={manage ? "users" : undefined}
          link={{ to: "/my-research/$id/team", params: { id: r.id } }}
        >
          {manage ? "Manage team" : "See the team"}
        </Button>
      }
    >
      <div className="team-line">
        <AvatarStack names={names} max={5} />
        <span className="muted-s">
          <SkelText>
            {names.length > 1
              ? listNames(names)
              : "Working with classmates? Invite up to " +
                `${view.rules.maxStudents - 1} co-authors by enrollment number.`}
          </SkelText>
        </span>
      </div>
      {manage && view.openInvitations ? (
        <Notice tone="review">
          {view.openInvitations}{" "}
          {view.openInvitations === 1 ? "invitation is" : "invitations are"}{" "}
          still open. You can send to a supervisor once every invitation is
          answered or withdrawn.
        </Notice>
      ) : null}
    </Panel>
  )
}

function Status({ view }: { view: ResearchView }) {
  const r = view.research
  return (
    <div className="rs-grid">
      <Panel>
        <div className="rs-main">
          <p className="rs-title">
            <SkelText>{r.title}</SkelText>
          </p>
          {r.researchCode ? (
            <ResearchId value={r.researchCode} size="lg" copyable />
          ) : null}
          <StageNotice view={view} />
          <ResearchJourney view={view} />
          <SupervisorPeople view={view} />
          <div>
            <h2 className="rs-h">Abstract</h2>
            <p className="rs-abs">
              <SkelText>{r.abstract || "No abstract given."}</SkelText>
            </p>
            <p className="rs-kw">
              <SkelText>{r.keywords.join(" · ")}</SkelText>
            </p>
          </div>
        </div>
      </Panel>
      {view.check ? (
        <Panel className="sub-check" flush title="Similarity check">
          <SimilarityReport check={view.check} rules={view.rules} />
        </Panel>
      ) : null}
    </div>
  )
}

function StageNotice({ view }: { view: ResearchView }) {
  const r = view.research
  if (r.stage === "awaiting_supervisor" && view.pending)
    return <Waiting view={view} />
  if (r.stage === "accepted")
    return (
      <Notice
        tone="info"
        title={`${view.supervisorName} accepted your request`}
      >
        Your supervisor reviews the title next. You get an email when they
        decide.
      </Notice>
    )
  if (r.stage === "title_approved")
    return (
      <SkelFill block>
        <Notice tone="success" title="Your title is approved">
          Your Research ID is permanent. Use it on your synopsis and thesis.
        </Notice>
      </SkelFill>
    )
  if (r.stage === "rejected")
    return (
      <Notice
        tone="blocked"
        title={`${view.supervisorName ?? "Your supervisor"} did not approve this title`}
        action={
          <Button size="sm" link={{ to: "/my-research/new" }}>
            Start a new idea
          </Button>
        }
      >
        {r.rejectNote}
      </Notice>
    )
  return null
}

function Waiting({ view }: { view: ResearchView }) {
  const withdraw = useWithdrawRequest()
  const [error, setError] = useState<string | null>(null)
  const pending = view.pending!
  return (
    <Notice
      tone="info"
      title={`Waiting for ${pending.supervisorName}`}
      action={
        <Button
          size="sm"
          loading={withdraw.isPending}
          onClick={() =>
            withdraw
              .mutateAsync({ researchId: view.research.id })
              .catch((e: unknown) =>
                setError(isAppError(e) ? e.message : "Something went wrong.")
              )
          }
        >
          Withdraw request
        </Button>
      }
    >
      Sent {formatListDate(pending.since)}. Your supervisor confirms you are
      their student, then accepts or declines.
      {error ? ` ${error}` : null}
    </Notice>
  )
}
