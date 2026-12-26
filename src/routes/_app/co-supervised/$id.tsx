import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  Notice,
  Panel,
  ResearchId,
  SAMPLE,
  SkelText,
  Team,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import {
  SimilarityReport,
  sampleCheck,
} from "@/components/app/similarity-report"
import { DEFAULT_RULES } from "@/domain/rules"
import { TimelinePanel } from "@/features/comments/timeline-panel"
import { FOR_SUPERVISOR } from "@/features/supervision/case-summary"
import { coSupervisedViewQuery } from "@/features/cosupervisor/cosupervisor.queries"
import { StageBadge } from "@/features/research/stage-badge"
import type { CoSupervisedView } from "@/features/cosupervisor/cosupervisor.queries"

/** What a co-supervisor sees: everything to read, a comment box, no decision buttons. */
export const Route = createFileRoute("/_app/co-supervised/$id")({
  staticData: { crumbs: ["Co-supervised", "Research"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(coSupervisedViewQuery(params.id)),
  head: () => ({ meta: [{ title: "Co-supervised research · Research Hub" }] }),
  component: CoSupervisedResearch,
  pendingComponent: CoSupervisedResearchPending,
})

/** One student's approved title, the usual case. */
function sampleView(): CoSupervisedView {
  return {
    research: {
      id: "sample",
      title: SAMPLE.title,
      abstract: SAMPLE.abstract,
      keywords: ["low back pain", "nurses", "core stability"],
      stage: "title_approved",
      researchCode: SAMPLE.researchId,
    },
    institute: "Institute of Physical Medicine and Rehabilitation",
    supervisorName: SAMPLE.supervisor,
    team: [{ name: SAMPLE.student, sub: `${SAMPLE.program} · 2022` }],
    check: {
      ...sampleCheck(),
      checkId: "sample",
      band: "original",
      at: new Date(2026, 11, 5),
    },
    bands: { warnAt: DEFAULT_RULES.warnAt, blockAt: DEFAULT_RULES.blockAt },
  }
}

function CoSupervisedResearchPending() {
  return (
    <PendingPage>
      <CoSupervisedResearchView id={Route.useParams().id} v={sampleView()} />
    </PendingPage>
  )
}

function CoSupervisedResearch() {
  const { id } = Route.useParams()
  const { data: v } = useSuspenseQuery(coSupervisedViewQuery(id))
  return <CoSupervisedResearchView id={id} v={v} />
}

function CoSupervisedResearchView({
  id,
  v,
}: {
  id: string
  v: CoSupervisedView
}) {
  const { session } = Route.useRouteContext()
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
        <SkelText>
          {v.supervisorName ?? "The main supervisor"} makes approval decisions.
          Your comments go to {students} and {supervisor}.
        </SkelText>
      </Notice>
      <div className="team-grid">
        <div className="team-side">
          <div className="team-line">
            <StageBadge stage={r.stage} />
            {r.researchCode ? <ResearchId value={r.researchCode} /> : null}
          </div>
          <p className="rs-title">
            <SkelText>{r.title}</SkelText>
          </p>
          <Panel title="Abstract">
            <p className="rs-abs">
              <SkelText>{r.abstract || "No abstract given."}</SkelText>
            </p>
            <p className="rs-kw">
              <SkelText>{r.keywords.join(" · ")}</SkelText>
            </p>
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
