import { Link, createFileRoute } from "@tanstack/react-router"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { Suspense } from "react"
import { z } from "zod"
import {
  EmptyState,
  RequestCard,
  RequestCardSkeleton,
  SkelText,
  Tabs,
} from "@/components/rh"
import { LoadError, PendingPage } from "@/components/app/route-states"
import { ageLabel, daysBetween } from "@/domain/dates"
import {
  RequestPanel,
  RequestPanelSkeleton,
} from "@/features/supervision/request-panel"
import {
  inboxQuery,
  placesQuery,
} from "@/features/supervision/supervision.queries"

export const Route = createFileRoute("/_app/supervisor/")({
  staticData: { crumbs: ["Supervision", "Requests"] },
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
  pendingComponent: RequestsPending,
})

function Head({ used, places }: { used?: number; places?: number }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Supervision requests</h1>
        <p>
          Students who chose you. You have{" "}
          {used === undefined ? (
            <SkelText>1 of 8</SkelText>
          ) : (
            `${used} of ${places}`
          )}{" "}
          places filled this year.
        </p>
      </div>
    </div>
  )
}

/** The list and the open request while they load. */
function RequestsSkeleton() {
  return (
    <div className="sv-grid">
      <div className="sv-list">
        {[0, 1, 2].map((i) => (
          <RequestCardSkeleton key={i} />
        ))}
      </div>
      <div className="sv-side">
        <RequestPanelSkeleton />
      </div>
    </div>
  )
}

function RequestsPending() {
  const tab = Route.useSearch().tab ?? "pending"
  return (
    <PendingPage>
      <Head />
      <Tabs
        items={[
          { id: "pending", label: "Waiting" },
          { id: "decided", label: "Decided" },
        ]}
        active={tab}
      />
      <RequestsSkeleton />
    </PendingPage>
  )
}

function Requests() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const tab = search.tab ?? "pending"
  const { data: places } = useSuspenseQuery(placesQuery)
  const { data: waiting } = useSuspenseQuery(inboxQuery("pending"))
  const {
    data: decided,
    isError: decidedFailed,
    refetch: refetchDecided,
  } = useQuery({
    ...inboxQuery("decided"),
    enabled: tab === "decided",
  })
  const list = tab === "pending" ? waiting : (decided ?? [])
  const selected = search.request ?? list[0]?.requestId
  const now = new Date()

  return (
    <>
      <Head used={places.used} places={places.places} />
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
      {tab === "decided" && !decided && decidedFailed ? (
        <LoadError
          what="Decided requests"
          onRetry={() => void refetchDecided()}
        />
      ) : tab === "decided" && !decided ? (
        <RequestsSkeleton />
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
              <Suspense fallback={<RequestPanelSkeleton />}>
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
