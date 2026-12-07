import { Link, createFileRoute } from "@tanstack/react-router"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { Suspense } from "react"
import { z } from "zod"
import { EmptyState, RequestCard, SkeletonLines, Tabs } from "@/components/rh"
import { ageLabel, daysBetween } from "@/domain/dates"
import { RequestPanel } from "@/features/supervision/request-panel"
import {
  inboxQuery,
  placesQuery,
} from "@/features/supervision/supervision.queries"

export const Route = createFileRoute("/_app/supervisor/")({
  validateSearch: z.object({
    request: z.string().max(64).optional().catch(undefined),
    tab: z.enum(["pending", "decided"]).optional().catch(undefined),
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(inboxQuery("pending")),
      context.queryClient.ensureQueryData(placesQuery),
    ]),
  head: () => ({ meta: [{ title: "Supervision requests · Research Hub" }] }),
  component: Requests,
})

function Requests() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const tab = search.tab ?? "pending"
  const { data: places } = useSuspenseQuery(placesQuery)
  const { data: waiting } = useSuspenseQuery(inboxQuery("pending"))
  const { data: decided } = useQuery({
    ...inboxQuery("decided"),
    enabled: tab === "decided",
  })
  const list = tab === "pending" ? waiting : (decided ?? [])
  const selected = search.request ?? list[0]?.requestId
  const now = new Date()

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Supervision requests</h1>
          <p>
            Students who chose you. You have {places.used} of {places.places}{" "}
            places filled this year.
          </p>
        </div>
      </div>
      <Tabs
        items={[
          {
            id: "pending",
            label: "Waiting",
            count: waiting.length || undefined,
          },
          { id: "decided", label: "Decided" },
        ]}
        active={tab}
        onChange={(id) =>
          navigate({ search: { tab: id as "pending" | "decided" } })
        }
      />
      {tab === "decided" && !decided ? (
        <SkeletonLines lines={4} label="Loading decided requests" />
      ) : list.length ? (
        <div
          className="sv-grid"
          data-open={search.request ? "true" : undefined}
        >
          <div className="sv-list">
            {list.map((r) => (
              <Link
                key={r.requestId}
                to="/supervisor"
                search={{ tab, request: r.requestId }}
                className="sv-pick"
              >
                <RequestCard
                  className={
                    tab === "pending" &&
                    daysBetween(r.when, now) > places.reminderDays
                      ? "sv-old"
                      : undefined
                  }
                  actions={false}
                  team={r.group.memberNames}
                  selected={r.requestId === selected}
                  student={r.student.name}
                  program={r.student.program ?? ""}
                  semester={r.student.semester ?? ""}
                  enrollment={r.student.enrollmentNo ?? ""}
                  when={ageLabel(r.when, now)}
                  score={r.score ?? 0}
                  title={r.title}
                  rules={places.bands}
                />
              </Link>
            ))}
          </div>
          {selected ? (
            <div className="sv-side">
              <Link to="/supervisor" search={{ tab }} className="sv-back">
                Back to the list
              </Link>
              <Suspense fallback={<div className="sv-loading" />}>
                <RequestPanel requestId={selected} rules={places.bands} />
              </Suspense>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          title={
            tab === "pending" ? "No requests waiting" : "Nothing decided yet"
          }
          body="When a student chooses you as their supervisor, the request appears here and you get an email."
        />
      )}
    </>
  )
}
