import { createFileRoute } from "@tanstack/react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { LoadError, PendingPage } from "@/components/app/route-states"
import {
  Button,
  EmptyState,
  Pagination,
  Panel,
  SearchBar,
  SkelText,
  Tabs,
} from "@/components/rh"
import { INSTITUTE_PAGE_SIZE, instituteListInput } from "@/domain/institutes"
import { pageList } from "@/domain/library"
import { AddInstituteDialog } from "@/features/institutes/add-institute-dialog"
import { InstitutesTable } from "@/features/institutes/institutes-table"
import { institutesQuery } from "@/features/institutes/institutes.queries"
import type {
  InstituteListRow,
  InstituteListState,
  InstitutesList,
  StageFilter,
} from "@/features/institutes/institutes.queries"

/** Defaults stay out of the URL, so each view has one address and one cache entry. */
const tidy = ({ stage, q, page }: InstituteListState): InstituteListState => ({
  stage: stage === "all" ? undefined : stage,
  q: q || undefined,
  page: page === 1 ? undefined : page,
})

const counted = (n: number) =>
  `${n.toLocaleString("en-GB")} ${n === 1 ? "institute" : "institutes"}`

export const Route = createFileRoute("/_app/kmu/institutes/")({
  staticData: { crumbs: ["Institutes"] },
  validateSearch: (raw): InstituteListState => {
    const r = instituteListInput.safeParse(raw)
    return r.success ? tidy(r.data) : {}
  },
  loaderDeps: ({ search }) => search,
  // As on /kmu/tags: the server waits for data, the browser keeps the old rows on screen.
  loader: async ({ context, deps }) => {
    const query = institutesQuery(deps)
    if (import.meta.env.SSR) await context.queryClient.ensureQueryData(query)
    else void context.queryClient.prefetchQuery(query)
  },
  head: () => ({ meta: [{ title: "Institutes · Research Hub" }] }),
  component: Institutes,
  pendingComponent: InstitutesPending,
})

const TABS = [
  { id: "all", label: "All" },
  { id: "requested", label: "Requests" },
  { id: "setting_up", label: "Setting up" },
  { id: "live", label: "Live" },
  { id: "suspended", label: "Suspended" },
  { id: "declined", label: "Declined" },
] as const

function Head({ onAdd }: { onAdd?: () => void }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Institutes</h1>
        <p>Every KMU institute and affiliated college on Research Hub.</p>
      </div>
      <Button variant="primary" icon="plus" onClick={onAdd}>
        Add an institute
      </Button>
    </div>
  )
}

const SAMPLE_LIST: InstitutesList = {
  institutes: [
    ["Institute of Physical Medicine and Rehabilitation", "IPMR", "live"],
    ["Peshawar Institute of Cardiology", "PIC", "live"],
    ["Institute of Public Health and Social Sciences", "IPHSS", "setting_up"],
    ["Swat College of Rehabilitation Sciences", "SCRS", "live"],
  ].map(([name, code, stage]) => ({
    id: code!,
    name: name!,
    code: code!,
    city: "Peshawar",
    status: "constituent",
    stage: stage as InstituteListRow["stage"],
    requestRef: null,
    createdAt: new Date(2026, 11, 5),
    admins: 1,
    research: 30,
    programs: 2,
    supervisors: 5,
    students: 40,
  })),
  total: 4,
  withoutAdmin: 0,
  counts: {
    requested: 0,
    setting_up: 1,
    live: 3,
    suspended: 0,
    declined: 0,
  },
  students: 160,
  unlistedRequests: [],
}

function InstitutesPending() {
  return (
    <PendingPage>
      <InstitutesView data={SAMPLE_LIST} state={{}} />
    </PendingPage>
  )
}

function Institutes() {
  const state = Route.useSearch()
  const { data, isPlaceholderData, isError, refetch } = useQuery(
    institutesQuery(state)
  )
  if (!data && isError)
    return (
      <>
        <Head />
        <LoadError what="The institute list" onRetry={() => void refetch()} />
      </>
    )
  if (!data) return <InstitutesPending />
  return <InstitutesView data={data} state={state} busy={isPlaceholderData} />
}

function InstitutesView({
  data,
  state,
  busy,
}: {
  data: InstitutesList
  state: InstituteListState
  /** The rows belong to the previous view; the new ones are loading. */
  busy?: boolean
}) {
  const navigate = Route.useNavigate()
  const { stage = "all", q = "", page = 1 } = state
  const show = (next: InstituteListState) =>
    void navigate({ search: tidy(next), replace: next.q !== q })
  const [adding, setAdding] = useState(false)
  const { counts, institutes, total, withoutAdmin, unlistedRequests } = data
  const all = Object.values(counts).reduce((a, b) => a + b, 0)
  const last = Math.max(1, Math.ceil(total / INSTITUTE_PAGE_SIZE))
  const from = (page - 1) * INSTITUTE_PAGE_SIZE + 1
  const to = Math.min(page * INSTITUTE_PAGE_SIZE, total)
  const tabs = TABS.map((t) => ({
    ...t,
    count: t.id === "all" ? all : counts[t.id],
  }))

  return (
    <>
      <Head onAdd={() => setAdding(true)} />
      <div className="kpis">
        <div className="kpi">
          <b>
            <SkelText>{counts.live}</SkelText>
          </b>
          <span>Live</span>
        </div>
        <div className="kpi">
          <b>
            <SkelText>{counts.setting_up}</SkelText>
          </b>
          <span>Setting up</span>
        </div>
        <div className="kpi">
          <b>
            <SkelText>{counts.requested}</SkelText>
          </b>
          <span>Requests to review</span>
        </div>
        <div className="kpi">
          <b>
            <SkelText>{data.students.toLocaleString("en-GB")}</SkelText>
          </b>
          <span>Students registered</span>
        </div>
      </div>
      <Tabs
        items={tabs}
        active={stage}
        onChange={(id) => show({ stage: id as StageFilter, q })}
      />
      <div className="acc-tools">
        <span className="acc-count" aria-live="polite">
          <SkelText>
            {counted(total)}
            {withoutAdmin ? ` · ${withoutAdmin} without an admin` : ""}
          </SkelText>
        </span>
        <SearchBar
          size="md"
          label="Search institutes"
          placeholder="Search by name, code or city"
          value={q}
          live
          onSearch={(next) => show({ stage, q: next })}
        />
      </div>
      {institutes.length ? (
        <div className="rh-busy" aria-busy={busy}>
          <InstitutesTable rows={institutes} />
        </div>
      ) : total ? (
        <EmptyState
          icon="building"
          title="This page is empty"
          body={`The list has ${last} ${last === 1 ? "page" : "pages"}.`}
          action={
            <Button onClick={() => show({ stage, q })}>Go to page 1</Button>
          }
        />
      ) : (
        <EmptyState
          icon="building"
          title={q ? "No institute matches" : "No institutes here yet"}
          body={
            q
              ? "Try part of the name, the code or the city."
              : "Add a constituent institute, or wait for a request."
          }
        />
      )}
      {last > 1 && institutes.length ? (
        <Pagination
          summary={`Showing ${from} to ${to} of ${counted(total)}`}
          pages={pageList(page, last)}
          current={page}
          onPage={(p) => show({ stage, q, page: p })}
        />
      ) : null}
      {unlistedRequests.length > 0 && (
        <Panel title="Students asking for an unlisted institute">
          <ul className="unlisted">
            {unlistedRequests.map((u) => (
              <li key={u.name}>
                <span>
                  {u.name}
                  {u.city ? <span className="muted-s"> · {u.city}</span> : null}
                </span>
                <b>
                  {u.students} {u.students === 1 ? "student" : "students"}
                </b>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <AddInstituteDialog open={adding} onOpenChange={setAdding} />
    </>
  )
}
