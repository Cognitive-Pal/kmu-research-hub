import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { EmptyState, Panel, Person, ResearchId } from "@/components/rh"
import { StageBadge } from "@/features/research/stage-badge"
import { supervisedQuery } from "@/features/supervision/supervision.queries"

export const Route = createFileRoute("/_app/supervisor/students")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(supervisedQuery("students")),
  head: () => ({ meta: [{ title: "My students · Research Hub" }] }),
  component: Students,
})

function Students() {
  const { data: list } = useSuspenseQuery(supervisedQuery("students"))
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>My students</h1>
          <p>Everyone you supervise, with their Research IDs once approved.</p>
        </div>
      </div>
      {list.length ? (
        <Panel flush>
          <ul className="st-list">
            {list.map((r) => (
              <li key={r.researchId}>
                <Person
                  name={r.studentName}
                  sub={`${r.program ?? ""} · Semester ${r.semester ?? ""}`}
                />
                <Link
                  className="st-list__title"
                  to="/supervisor/research/$id"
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
          icon="users"
          title="No students yet"
          body="Students you accept appear here."
        />
      )}
    </>
  )
}
