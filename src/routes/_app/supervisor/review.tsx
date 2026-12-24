import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Suspense } from "react"
import { z } from "zod"
import { EmptyState, Person, SimilarityBadge, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { ageLabel } from "@/domain/dates"
import { StageBadge } from "@/features/research/stage-badge"
import { ReviewPanel } from "@/features/supervision/review-panel"
import {
  SAMPLE_PLACES,
  SAMPLE_SUPERVISED,
} from "@/features/supervision/supervision-samples"
import {
  placesQuery,
  supervisedQuery,
} from "@/features/supervision/supervision.queries"
import type { BandRules } from "@/components/rh"
import type { SupervisedItem } from "@/features/supervision/supervision.queries"

export const Route = createFileRoute("/_app/supervisor/review")({
  staticData: { crumbs: ["Supervision", "Titles to review"] },
  validateSearch: z.object({
    research: z.string().max(64).optional().catch(undefined),
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(supervisedQuery("review")),
      context.queryClient.ensureQueryData(placesQuery),
    ]),
  head: () => ({ meta: [{ title: "Titles to review · Research Hub" }] }),
  component: Review,
  pendingComponent: ReviewPending,
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Titles to review</h1>
        <p>
          Students you accepted. Approve the title to issue its Research ID, or
          ask for a revision.
        </p>
      </div>
    </div>
  )
}

function ReviewPending() {
  return (
    <PendingPage>
      <ReviewView list={SAMPLE_SUPERVISED} bands={SAMPLE_PLACES.bands} />
    </PendingPage>
  )
}

function Review() {
  const search = Route.useSearch()
  const { data: list } = useSuspenseQuery(supervisedQuery("review"))
  const { data: places } = useSuspenseQuery(placesQuery)
  return (
    <ReviewView list={list} bands={places.bands} research={search.research} />
  )
}

function ReviewView({
  list,
  bands,
  research,
}: {
  list: Array<SupervisedItem>
  bands: BandRules
  research?: string
}) {
  const selected = research ?? list[0]?.researchId
  const now = new Date()
  return (
    <>
      <Head />
      {list.length ? (
        <div className="sv-grid" data-open={research ? "true" : undefined}>
          <div className="sv-list">
            {list.map((r) => (
              <Link
                key={r.researchId}
                to="/supervisor/review"
                search={{ research: r.researchId }}
                className="sv-pick"
              >
                <article
                  className="rh-req"
                  data-selected={r.researchId === selected ? "true" : undefined}
                >
                  <div className="rh-req__head">
                    <Person
                      name={r.studentName}
                      sub={`${r.program ?? ""} · Semester ${r.semester ?? ""}`}
                    />
                    <span className="rh-req__time">
                      <SkelText>{ageLabel(r.updatedAt, now)}</SkelText>
                    </span>
                  </div>
                  <p className="rh-req__title">
                    <SkelText>{r.title}</SkelText>
                  </p>
                  <div className="rh-req__row">
                    <SimilarityBadge score={r.score ?? 0} rules={bands} />
                    <StageBadge stage={r.stage} />
                  </div>
                </article>
              </Link>
            ))}
          </div>
          {selected ? (
            <div className="sv-side">
              <Link to="/supervisor/review" className="sv-back">
                Back to the list
              </Link>
              <Suspense
                fallback={
                  <PendingPage>
                    <ReviewPanel researchId={selected} rules={bands} />
                  </PendingPage>
                }
              >
                <ReviewPanel researchId={selected} rules={bands} />
              </Suspense>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          title="No titles to review"
          body="When you accept a student, their title waits here for your approval."
        />
      )}
    </>
  )
}
