import { Link, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Suspense } from "react"
import { z } from "zod"
import { EmptyState, Person, SimilarityBadge } from "@/components/rh"
import { ageLabel } from "@/domain/dates"
import { StageBadge } from "@/features/research/stage-badge"
import { ReviewPanel } from "@/features/supervision/review-panel"
import {
  placesQuery,
  supervisedQuery,
} from "@/features/supervision/supervision.queries"

export const Route = createFileRoute("/_app/supervisor/review")({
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
})

function Review() {
  const search = Route.useSearch()
  const { data: list } = useSuspenseQuery(supervisedQuery("review"))
  const { data: places } = useSuspenseQuery(placesQuery)
  const selected = search.research ?? list[0]?.researchId
  const now = new Date()
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Titles to review</h1>
          <p>
            Students you accepted. Approve the title to issue its Research ID,
            or ask for a revision.
          </p>
        </div>
      </div>
      {list.length ? (
        <div
          className="sv-grid"
          data-open={search.research ? "true" : undefined}
        >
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
                      {ageLabel(r.updatedAt, now)}
                    </span>
                  </div>
                  <p className="rh-req__title">{r.title}</p>
                  <div className="rh-req__row">
                    <SimilarityBadge
                      score={r.score ?? 0}
                      rules={places.bands}
                    />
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
              <Suspense fallback={<div className="sv-loading" />}>
                <ReviewPanel researchId={selected} rules={places.bands} />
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
