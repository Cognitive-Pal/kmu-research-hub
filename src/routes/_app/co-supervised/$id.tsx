import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  Notice,
  Panel,
  Person,
  PersonSkeleton,
  ResearchId,
  SAMPLE,
  SkelFill,
  SkelText,
  Team,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import {
  SimilarityReport,
  SimilarityReportSkeleton,
} from "@/components/app/similarity-report"
import {
  TimelinePanel,
  TimelinePanelSkeleton,
} from "@/features/comments/timeline-panel"
import { FOR_SUPERVISOR } from "@/features/supervision/case-summary"
import { coSupervisedViewQuery } from "@/features/cosupervisor/cosupervisor.queries"
import { StageBadge } from "@/features/research/stage-badge"

/** What a co-supervisor sees: everything to read, a comment box, no decision buttons. */
export const Route = createFileRoute("/_app/co-supervised/$id")({
  staticData: { crumbs: ["Co-supervised", "Research"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(coSupervisedViewQuery(params.id)),
  head: () => ({ meta: [{ title: "Co-supervised research · Research Hub" }] }),
  component: CoSupervisedResearch,
  pendingComponent: CoSupervisedResearchPending,
})

function CoSupervisedResearchPending() {
  const { session } = Route.useRouteContext()
  const people = [
    ["Lead author", SAMPLE.student, "DPT · Semester 9"],
    ["Main supervisor", SAMPLE.supervisor, undefined],
  ] as const
  return (
    <PendingPage>
      <Notice
        tone="info"
        icon="layers"
        title="You are co-supervisor on this research"
      >
        <SkelText>
          {SAMPLE.supervisor} makes approval decisions. Your comments go to{" "}
          {SAMPLE.student} and {SAMPLE.supervisor}.
        </SkelText>
      </Notice>
      <div className="team-grid">
        <div className="team-side">
          <div className="team-line">
            <SkelFill>
              <StageBadge stage="title_approved" />
            </SkelFill>
            <SkelFill>
              <ResearchId value={SAMPLE.researchId} />
            </SkelFill>
          </div>
          <p className="rs-title">
            <SkelText>{SAMPLE.title}</SkelText>
          </p>
          <Panel title="Abstract">
            <p className="rs-abs">
              <SkelText>{SAMPLE.abstract}</SkelText>
            </p>
            <p className="rs-kw">
              <SkelText>low back pain · nurses · core stability</SkelText>
            </p>
          </Panel>
          <Panel flush title="Similarity check">
            <SimilarityReportSkeleton showSupervisor />
          </Panel>
          <TimelinePanelSkeleton
            canComment
            notifyNote={`A comment reaches ${SAMPLE.student} and ${SAMPLE.supervisor}.`}
          />
        </div>
        <Panel title="People">
          <ul className="rh-team">
            {people.map(([role, name, sub]) => (
              <li className="rh-team__row" key={role}>
                <PersonSkeleton name={name} sub={sub} />
                <span className="rh-team__role">{role}</span>
                <span className="rh-team__status" />
                <span />
              </li>
            ))}
            <li className="rh-team__row">
              <Person name={session.name} />
              <span className="rh-team__role">
                Co-supervisor
                <span className="rh-team__you">You</span>
              </span>
              <span className="rh-team__status" />
              <span />
            </li>
          </ul>
        </Panel>
      </div>
    </PendingPage>
  )
}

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
            <Panel flush title="Similarity check">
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
