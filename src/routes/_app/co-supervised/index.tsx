import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { EmptyState, Panel, Person, ResearchId } from "@/components/rh"
import { coSupervisedListQuery } from "@/features/cosupervisor/cosupervisor.queries"
import { StageBadge } from "@/features/research/stage-badge"

export const Route = createFileRoute("/_app/co-supervised/")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(coSupervisedListQuery),
  head: () => ({ meta: [{ title: "Co-supervised · Research Hub" }] }),
  component: CoSupervised,
})

function CoSupervised() {
  const { data: list } = useSuspenseQuery(coSupervisedListQuery)
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Co-supervised</h1>
          <p>
            Research where you are co-supervisor. You read and comment; the main
            supervisor decides.
          </p>
        </div>
      </div>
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
