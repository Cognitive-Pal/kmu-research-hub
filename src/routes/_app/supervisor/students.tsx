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
import { StageBadge } from "@/features/research/stage-badge"
import { supervisedQuery } from "@/features/supervision/supervision.queries"

export const Route = createFileRoute("/_app/supervisor/students")({
  staticData: { crumbs: ["My students"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(supervisedQuery("students")),
  head: () => ({ meta: [{ title: "My students · Research Hub" }] }),
  component: Students,
  pendingComponent: StudentsPending,
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>My students</h1>
        <p>Everyone you supervise, with their Research IDs once approved.</p>
      </div>
    </div>
  )
}

function StudentsPending() {
  return (
    <PendingPage>
      <Head />
      <Panel flush>
        <ul className="st-list">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <PersonSkeleton name={SAMPLE.student} sub="DPT · Semester 9" />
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

function Students() {
  const { data: list } = useSuspenseQuery(supervisedQuery("students"))
  return (
    <>
      <Head />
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
