import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  EmptyState,
  Panel,
  Person,
  PersonSkeleton,
  ResearchId,
  SAMPLE,
  SkelFill,
  SkelText,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { coSupervisedListQuery } from "@/features/cosupervisor/cosupervisor.queries"
import { StageBadge } from "@/features/research/stage-badge"

export const Route = createFileRoute("/_app/co-supervised/")({
  staticData: { crumbs: ["Co-supervised"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(coSupervisedListQuery),
  head: () => ({ meta: [{ title: "Co-supervised · Research Hub" }] }),
  component: CoSupervised,
  pendingComponent: CoSupervisedPending,
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Co-supervised</h1>
        <p>
          Research where you are co-supervisor. You read and comment; the main
          supervisor decides.
        </p>
      </div>
    </div>
  )
}

function CoSupervisedPending() {
  return (
    <PendingPage>
      <Head />
      <Panel flush>
        <ul className="st-list">
          {[0, 1].map((i) => (
            <li key={i}>
              <PersonSkeleton
                name={SAMPLE.student}
                sub={`IPMR · Main supervisor ${SAMPLE.supervisor}`}
              />
              <span className="st-list__title">
                <SkelText>{SAMPLE.title}</SkelText>
              </span>
              <div className="st-list__meta">
                <SkelFill>
                  <ResearchId value={SAMPLE.researchId} copyable />
                </SkelFill>
                <SkelFill>
                  <StageBadge stage="title_approved" />
                </SkelFill>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </PendingPage>
  )
}

function CoSupervised() {
  const { data: list } = useSuspenseQuery(coSupervisedListQuery)
  return (
    <>
      <Head />
      {list.length ? (
        <Panel flush>
          <ul className="st-list">
            {list.map((r) => (
              <li key={r.researchId}>
                <Person
                  name={r.leadName ?? ""}
                  sub={`${r.institute} · Main supervisor ${r.supervisorName ?? ""}`}
                />
                <Link
                  className="st-list__title"
                  to="/co-supervised/$id"
                  params={{ id: r.researchId }}
                >
                  {r.title}
                </Link>
                <div className="st-list__meta">
                  {r.researchCode ? (
                    <ResearchId value={r.researchCode} copyable />
                  ) : null}
                  <StageBadge stage={r.stage} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <EmptyState
          icon="layers"
          title="Nothing co-supervised yet"
          body="When a main supervisor adds you as co-supervisor, the research appears here and you get an email."
        />
      )}
    </>
  )
}
