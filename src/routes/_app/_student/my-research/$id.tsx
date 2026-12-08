import { createFileRoute } from "@tanstack/react-router"
import {
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { useState } from "react"
import {
  AvatarStack,
  Button,
  Notice,
  Panel,
  Person,
  ResearchId,
  SAMPLE,
  SkelFill,
  SkelText,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import {
  SimilarityReport,
  SimilarityReportSkeleton,
} from "@/components/app/similarity-report"
import { formatListDate } from "@/domain/dates"
import { listNames } from "@/domain/team"
import {
  TimelinePanel,
  TimelinePanelSkeleton,
} from "@/features/comments/timeline-panel"
import {
  ResearchEditor,
  ResearchEditorSkeleton,
} from "@/features/research/research-editor"
import {
  ResearchJourney,
  ResearchJourneySkeleton,
} from "@/features/research/research-journey"
import { useWithdrawRequest } from "@/features/research/research.mutations"
import {
  myResearchQuery,
  newResearchOptionsQuery,
  researchViewQuery,
} from "@/features/research/research.queries"
import {
  SupervisorPeople,
  SupervisorPeopleSkeleton,
} from "@/features/research/supervisor-people"
import { StageBadge } from "@/features/research/stage-badge"
import { isAppError } from "@/lib/app-error"
import type { ResearchView } from "@/features/research/research.queries"
import type { ReactNode } from "react"

export const Route = createFileRoute("/_app/_student/my-research/$id")({
  staticData: { crumbs: ["My research"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(researchViewQuery(params.id)),
  head: () => ({ meta: [{ title: "My research · Research Hub" }] }),
  component: ResearchPage,
  pendingComponent: ResearchPagePending,
})

const NOTIFY = "Your team and supervisors are notified."

function Head({
  editable,
  started,
  badge,
}: {
  editable: boolean
  started?: string
  badge: ReactNode
}) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>{editable ? "Your research idea" : "My research"}</h1>
        <p>Started {started ?? <SkelText>{SAMPLE.date}</SkelText>}.</p>
      </div>
      {badge}
    </div>
  )
}

/** The home page may already know whether this research is still a draft. */
function ResearchPagePending() {
  const { id } = Route.useParams()
  const mine = useQueryClient().getQueryData(myResearchQuery.queryKey)
  const known = mine?.research.id === id ? mine.research : undefined
  const editable =
    !!mine?.canEdit && (known?.stage === "draft" || known?.stage === "revision")
  return (
    <PendingPage>
      <Head
        editable={editable}
        badge={
          <SkelFill>
            <StageBadge stage={known?.stage ?? "title_approved"} />
          </SkelFill>
        }
      />
      {editable ? (
        <ResearchEditorSkeleton mode="draft" />
      ) : (
        <div className="rs-grid">
          <Panel>
            <div className="rs-main">
              <p className="rs-title">
                <SkelText>{known?.title ?? SAMPLE.title}</SkelText>
              </p>
              {!known || known.researchCode ? (
                <SkelFill>
                  <ResearchId value={SAMPLE.researchId} size="lg" copyable />
                </SkelFill>
              ) : null}
              <SkelFill block>
                <Notice tone="success" title="Your title is approved">
                  Your Research ID is permanent. Use it on your synopsis and
                  thesis.
                </Notice>
              </SkelFill>
              <ResearchJourneySkeleton />
              <SupervisorPeopleSkeleton />
              <div>
                <h2 className="rs-h">Abstract</h2>
                <p className="rs-abs">
                  <SkelText>{SAMPLE.abstract}</SkelText>
                </p>
                <p className="rs-kw">
                  <SkelText>low back pain · nurses · core stability</SkelText>
                </p>
              </div>
            </div>
          </Panel>
          <Panel className="sub-check" flush title="Similarity check">
            <SimilarityReportSkeleton matches={1} />
          </Panel>
        </div>
      )}
      <TimelinePanelSkeleton canComment notifyNote={NOTIFY} />
    </PendingPage>
  )
}

function ResearchPage() {
  const { id } = Route.useParams()
  const { data: view } = useSuspenseQuery(researchViewQuery(id))
  const r = view.research
  const editable =
    view.canEdit && (r.stage === "draft" || r.stage === "revision")
  const { data: options } = useQuery({
    ...newResearchOptionsQuery,
    enabled: editable,
  })

  return (
    <>
      <Head
        editable={editable}
        started={formatListDate(r.createdAt)}
        badge={<StageBadge stage={r.stage} />}
      />
      <TeamSummary view={view} />
      {editable ? (
        options ? (
          <ResearchEditor
            key={`${r.id}-${r.stage}`}
            mode={r.stage === "revision" ? "revision" : "draft"}
            view={view}
            supervisors={options.supervisors}
            rules={view.rules}
          />
        ) : (
          <ResearchEditorSkeleton mode="draft" />
        )
      ) : (
        <Status view={view} />
      )}
      <TimelinePanel researchId={r.id} canComment notifyNote={NOTIFY} />
    </>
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
          {names.length > 1
            ? listNames(names)
            : "Working with classmates? Invite up to " +
              `${view.rules.maxStudents - 1} co-authors by enrollment number.`}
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
          <p className="rs-title">{r.title}</p>
          {r.researchCode ? (
            <ResearchId value={r.researchCode} size="lg" copyable />
          ) : null}
          <StageNotice view={view} />
          <ResearchJourney view={view} />
          <SupervisorPeople view={view} />
          <div>
            <h2 className="rs-h">Abstract</h2>
            <p className="rs-abs">{r.abstract}</p>
            <p className="rs-kw">{r.keywords.join(" · ")}</p>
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
      <Notice tone="success" title="Your title is approved">
        Your Research ID is permanent. Use it on your synopsis and thesis.
      </Notice>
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
