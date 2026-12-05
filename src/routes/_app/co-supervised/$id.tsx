import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Notice, Panel, ResearchId, Team } from "@/components/rh"
import { SimilarityReport } from "@/components/app/similarity-report"
import { TimelinePanel } from "@/features/comments/timeline-panel"
import { FOR_SUPERVISOR } from "@/features/supervision/case-summary"
import { coSupervisedViewQuery } from "@/features/cosupervisor/cosupervisor.queries"
import { StageBadge } from "@/features/research/stage-badge"

/** What a co-supervisor sees: everything to read, a comment box, no decision buttons. */
export const Route = createFileRoute("/_app/co-supervised/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(coSupervisedViewQuery(params.id)),
  head: () => ({ meta: [{ title: "Co-supervised research · Research Hub" }] }),
  component: CoSupervisedResearch,
})

function CoSupervisedResearch() {
  const { id } = Route.useParams()
  const { session } = Route.useRouteContext()
  const { data: v } = useSuspenseQuery(coSupervisedViewQuery(id))
  const r = v.research
  const students =
    v.team.length > 1 ? "the students" : (v.team[0]?.name ?? "the student")
  const supervisor = v.supervisorName ?? "the main supervisor"
  return (
    <>
      <Notice
        tone="info"
        icon="layers"
        title="You are co-supervisor on this research"
      >
        {v.supervisorName ?? "The main supervisor"} makes approval decisions.
        Your comments go to {students} and {supervisor}.
      </Notice>
      <div className="team-grid">
        <div className="team-side">
          <div className="team-line">
            <StageBadge stage={r.stage} />
            {r.researchCode ? <ResearchId value={r.researchCode} /> : null}
          </div>
          <p className="rs-title">{r.title}</p>
          <Panel title="Abstract">
            <p className="rs-abs">{r.abstract}</p>
            <p className="rs-kw">{r.keywords.join(" · ")}</p>
          </Panel>
          {v.check ? (
            <Panel className="sub-check" flush title="Similarity check">
              <SimilarityReport
                check={v.check}
                rules={v.bands}
                explanation={FOR_SUPERVISOR[v.check.band]}
                showSupervisor
              />
            </Panel>
          ) : null}
          <TimelinePanel
            researchId={id}
            canComment
            notifyNote={`A comment reaches ${students} and ${supervisor}.`}
          />
        </div>
        <Panel title="People">
          <Team
            members={[
              ...v.team.map((m, i) => ({
                id: `s${i}`,
                name: m.name,
                sub: m.sub,
                role: i === 0 ? "Lead author" : "Co-author",
              })),
              ...(v.supervisorName
                ? [
                    {
                      id: "sup",
                      name: v.supervisorName,
                      role: "Main supervisor",
                    },
                  ]
                : []),
              {
                id: "you",
                name: session.name,
                role: "Co-supervisor",
                you: true,
              },
            ]}
          />
        </Panel>
      </div>
    </>
  )
}
