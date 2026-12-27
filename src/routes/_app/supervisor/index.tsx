import { Link, createFileRoute } from "@tanstack/react-router"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { Suspense } from "react"
import { z } from "zod"
import { EmptyState, RequestCard, SkelText, Tabs } from "@/components/rh"
import { LoadError, PendingPage } from "@/components/app/route-states"
import { ageLabel, daysBetween } from "@/domain/dates"
import { PastThesesPanel } from "@/features/past-theses/past-theses-panel"
import { pastThesesQuery } from "@/features/past-theses/past-theses.queries"
import { RequestPanel } from "@/features/supervision/request-panel"
import {
  SAMPLE_PLACES,
  sampleInbox,
} from "@/features/supervision/supervision-samples"
import {
  inboxQuery,
  placesQuery,
} from "@/features/supervision/supervision.queries"
import type { InboxItem } from "@/features/supervision/supervision.queries"

type Tab = "pending" | "decided"
type Places = typeof SAMPLE_PLACES

export const Route = createFileRoute("/_app/supervisor/")({
  staticData: { crumbs: ["Dashboard"] },
  validateSearch: z.object({
    request: z.string().max(64).optional().catch(undefined),
    tab: z.enum(["pending", "decided"]).optional().catch(undefined),
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(inboxQuery("pending")),
      context.queryClient.ensureQueryData(placesQuery),
      context.queryClient.ensureQueryData(pastThesesQuery),
    ]),
  head: () => ({ meta: [{ title: "Supervision requests · Research Hub" }] }),
  component: Requests,
  pendingComponent: RequestsPending,
})

function Head({ used, places }: { used: number; places: number }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Supervision requests</h1>
        <p>
          Students who chose you. You have{" "}
          <SkelText>
            {used} of {places}
          </SkelText>{" "}
          places filled this year.
        </p>
      </div>
    </div>
  )
}

function RequestsPending() {
  const tab = Route.useSearch().tab ?? "pending"
  return (
    <PendingPage>
      <RequestsView
        tab={tab}
        places={SAMPLE_PLACES}
        waiting={sampleInbox()}
        list={sampleInbox()}
      />
    </PendingPage>
  )
}

function Requests() {
  const search = Route.useSearch()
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
  if (tab === "decided" && !decided && decidedFailed)
    return (
      <LoadError
        what="Decided requests"
        onRetry={() => void refetchDecided()}
      />
    )
  return (
    <>
      <RequestsView
        tab={tab}
        request={search.request}
        places={places}
        waiting={waiting}
        list={tab === "pending" ? waiting : decided}
      />
      <PastThesesPanel />
    </>
  )
}

/** The requests of one tab beside the open one; `list` is missing while it loads. */
function RequestsView({
  tab,
  request,
  places,
  waiting,
  list,
}: {
  tab: Tab
  request?: string
  places: Places
  waiting: Array<InboxItem>
  list?: Array<InboxItem>
}) {
  const navigate = Route.useNavigate()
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
        onChange={(id) => navigate({ search: { tab: id as Tab } })}
      />
      {!list ? (
        <PendingPage>
          <RequestGrid tab={tab} places={places} list={sampleInbox()} />
        </PendingPage>
      ) : list.length ? (
        <RequestGrid tab={tab} request={request} places={places} list={list} />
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

function RequestGrid({
  tab,
  request,
  places,
  list,
}: {
  tab: Tab
  request?: string
  places: Places
  list: Array<InboxItem>
}) {
  const selected = request ?? list[0]?.requestId
  const now = new Date()
  return (
    <div className="sv-grid" data-open={request ? "true" : undefined}>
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
          <Suspense
            fallback={
              <PendingPage>
                <RequestPanel requestId={selected} rules={places.bands} />
              </PendingPage>
            }
          >
            <RequestPanel requestId={selected} rules={places.bands} />
          </Suspense>
        </div>
      ) : null}
    </div>
  )
}
