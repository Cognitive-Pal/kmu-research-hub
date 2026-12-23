import { createFileRoute } from "@tanstack/react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { LoadError, PendingPage } from "@/components/app/route-states"
import {
  Button,
  EmptyState,
  Panel,
  SearchBar,
  SkelText,
  Tabs,
} from "@/components/rh"
import { AddInstituteDialog } from "@/features/institutes/add-institute-dialog"
import {
  InstitutesTable,
  InstitutesTableSkeleton,
  needsAdmin,
} from "@/features/institutes/institutes-table"
import { institutesQuery } from "@/features/institutes/institutes.queries"
import type { StageFilter } from "@/features/institutes/institutes.queries"

export const Route = createFileRoute("/_app/kmu/institutes/")({
  staticData: { crumbs: ["Institutes"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(institutesQuery()),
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
const KPIS = ["Live", "Setting up", "Requests to review", "Students registered"]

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

function InstitutesPending() {
  return (
    <PendingPage>
      <Head />
      <div className="kpis">
        {KPIS.map((label) => (
          <div className="kpi" key={label}>
            <b>
              <SkelText>0</SkelText>
            </b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <Tabs
        items={TABS.map((t) => ({ ...t, count: <SkelText>0</SkelText> }))}
        active="all"
      />
      <div className="acc-tools">
        <span className="acc-count">
          <SkelText>7 institutes</SkelText>
        </span>
        <SearchBar
          size="md"
          label="Search institutes"
          placeholder="Search by name or code"
        />
      </div>
      <InstitutesTableSkeleton />
    </PendingPage>
  )
}

function Institutes() {
  const [stage, setStage] = useState<StageFilter>("all")
  const [search, setSearch] = useState("")
  const [adding, setAdding] = useState(false)
  const { data, isPlaceholderData, isError, refetch } = useQuery({
    ...institutesQuery(stage, search),
    placeholderData: keepPreviousData,
  })
  if (!data && isError)
    return (
      <>
        <Head onAdd={() => setAdding(true)} />
        <LoadError what="The institute list" onRetry={() => void refetch()} />
      </>
    )
  if (!data) return <InstitutesPending />
  const { counts, institutes, unlistedRequests } = data
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const students = institutes.reduce((a, r) => a + r.students, 0)
  const withoutAdmin = institutes.filter(needsAdmin).length
  const tabs = TABS.map((t) => ({
    ...t,
    count: t.id === "all" ? total : counts[t.id],
  }))

  return (
    <>
      <Head onAdd={() => setAdding(true)} />
      <div className="kpis">
        <div className="kpi">
          <b>{counts.live}</b>
          <span>Live</span>
        </div>
        <div className="kpi">
          <b>{counts.setting_up}</b>
          <span>Setting up</span>
        </div>
        <div className="kpi">
          <b>{counts.requested}</b>
          <span>Requests to review</span>
        </div>
        <div className="kpi">
          <b>
            {stage === "all" && !search
              ? students.toLocaleString("en-GB")
              : "–"}
          </b>
          <span>Students registered</span>
        </div>
      </div>
      <Tabs
        items={tabs}
        active={stage}
        onChange={(id) => setStage(id as StageFilter)}
      />
      <div className="acc-tools">
        <span className="acc-count">
          {institutes.length}{" "}
          {institutes.length === 1 ? "institute" : "institutes"}
          {withoutAdmin ? ` · ${withoutAdmin} without an admin` : ""}
        </span>
        <SearchBar
          size="md"
          label="Search institutes"
          placeholder="Search by name or code"
          value={search}
          onSearch={setSearch}
        />
      </div>
      {institutes.length ? (
        <div className="rh-busy" aria-busy={isPlaceholderData}>
          <InstitutesTable rows={institutes} />
        </div>
      ) : (
        <EmptyState
          icon="building"
          title={search ? "No institute matches" : "No institutes here yet"}
          body={
            search
              ? "Try part of the name or the code."
              : "Add a constituent institute, or wait for a request."
          }
        />
      )}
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
