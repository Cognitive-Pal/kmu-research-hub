import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  AvatarStack,
  Button,
  Panel,
  ResearchId,
  SkelText,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { TimelinePanel } from "@/features/comments/timeline-panel"
import { CoSupervisorPanel } from "@/features/cosupervisor/cosupervisor-panel"
import { StageBadge } from "@/features/research/stage-badge"
import { CaseSummary } from "@/features/supervision/case-summary"
import {
  SAMPLE_PLACES,
  sampleCaseFile,
} from "@/features/supervision/supervision-samples"
import {
  placesQuery,
  reviewDetailQuery,
} from "@/features/supervision/supervision.queries"
import { listNames } from "@/domain/team"
import type { BandRules } from "@/components/rh"
import type { CaseFile } from "@/features/supervision/supervision.queries"

/** One supervised research: the case, the team, the co-supervisor and the activity. */
export const Route = createFileRoute("/_app/supervisor/research/$id")({
  staticData: { crumbs: ["My students", "Research"] },
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(reviewDetailQuery(params.id)),
      context.queryClient.ensureQueryData(placesQuery),
    ]),
  head: () => ({ meta: [{ title: "Student research · Research Hub" }] }),
  component: SupervisedResearch,
  pendingComponent: SupervisedResearchPending,
})

const NOTIFY = "The students and the co-supervisor are notified."

function BackButton() {
  return (
    <Button size="sm" icon="arrow-left" link={{ to: "/supervisor/students" }}>
      My students
    </Button>
  )
}

/** Shaped like one student's title, the usual case. */
function SupervisedResearchPending() {
  return (
    <PendingPage>
      <SupervisedResearchView
        id={Route.useParams().id}
        d={sampleCaseFile()}
        bands={SAMPLE_PLACES.bands}
      />
    </PendingPage>
  )
}

function SupervisedResearch() {
  const { id } = Route.useParams()
  const { data: d } = useSuspenseQuery(reviewDetailQuery(id))
  const { data: places } = useSuspenseQuery(placesQuery)
  return <SupervisedResearchView id={id} d={d} bands={places.bands} />
}

function SupervisedResearchView({
  id,
  d,
  bands,
}: {
  id: string
  d: CaseFile
  bands: BandRules
}) {
  const r = d.research
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>
            <SkelText>
              {d.team.length > 1 ? listNames(d.team) : d.student.name}
            </SkelText>
          </h1>
          <p>
            <SkelText>{d.student.institute}</SkelText>
          </p>
        </div>
        <BackButton />
      </div>
      <div className="team-grid">
        <Panel className="sv-detail" flush>
          <div className="rh-panel__body">
            <div className="team-line">
              <StageBadge stage={r.stage} />
              {r.researchCode ? (
                <ResearchId value={r.researchCode} copyable />
              ) : null}
            </div>
            <CaseSummary
              file={d}
              rules={bands}
              sub={
                d.team.length > 1
                  ? `Lead of a group of ${d.team.length}`
                  : "Student"
              }
            />
          </div>
        </Panel>
        <div className="team-side">
          {d.team.length > 1 ? (
            <Panel title={`Group of ${d.team.length}`}>
              <div className="team-line">
                <AvatarStack names={d.team} max={5} />
                <span className="muted-s">
                  <SkelText>{listNames(d.team)}</SkelText>
                </span>
              </div>
            </Panel>
          ) : null}
          <CoSupervisorPanel researchId={id} studentName={d.student.name} />
          <TimelinePanel researchId={id} canComment notifyNote={NOTIFY} />
        </div>
      </div>
    </>
  )
}
