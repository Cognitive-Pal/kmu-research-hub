import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { AvatarStack, Button, Panel, ResearchId } from "@/components/rh"
import { TimelinePanel } from "@/features/comments/timeline-panel"
import { CoSupervisorPanel } from "@/features/cosupervisor/cosupervisor-panel"
import { StageBadge } from "@/features/research/stage-badge"
import { CaseSummary } from "@/features/supervision/case-summary"
import {
  placesQuery,
  reviewDetailQuery,
} from "@/features/supervision/supervision.queries"
import { listNames } from "@/domain/team"

/** One supervised research: the case, the team, the co-supervisor and the activity. */
export const Route = createFileRoute("/_app/supervisor/research/$id")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(reviewDetailQuery(params.id)),
      context.queryClient.ensureQueryData(placesQuery),
    ]),
  head: () => ({ meta: [{ title: "Student research · Research Hub" }] }),
  component: SupervisedResearch,
})

function SupervisedResearch() {
  const { id } = Route.useParams()
  const { data: d } = useSuspenseQuery(reviewDetailQuery(id))
  const { data: places } = useSuspenseQuery(placesQuery)
  const r = d.research
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>{d.team.length > 1 ? listNames(d.team) : d.student.name}</h1>
          <p>{d.student.institute}</p>
        </div>
        <Button
          size="sm"
          icon="arrow-left"
          link={{ to: "/supervisor/students" }}
        >
          My students
        </Button>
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
              rules={places.bands}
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
                <span className="muted-s">{listNames(d.team)}</span>
              </div>
            </Panel>
          ) : null}
          <CoSupervisorPanel researchId={id} studentName={d.student.name} />
          <TimelinePanel
            researchId={id}
            canComment
            notifyNote="The students and the co-supervisor are notified."
          />
        </div>
      </div>
    </>
  )
}
