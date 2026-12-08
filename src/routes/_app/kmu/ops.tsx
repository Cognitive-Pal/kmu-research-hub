import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  Button,
  DataTable,
  EmptyState,
  Notice,
  SkelText,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { jobKindLabel } from "@/domain/audit"
import { formatDateTime } from "@/domain/dates"
import { useRetryJob } from "@/features/ops/ops.mutations"
import { failedJobsQuery } from "@/features/ops/ops.queries"
import { isAppError } from "@/lib/app-error"

export const Route = createFileRoute("/_app/kmu/ops")({
  staticData: { crumbs: ["Operations", "Failed jobs"] },
  loader: ({ context }) => context.queryClient.ensureQueryData(failedJobsQuery),
  head: () => ({ meta: [{ title: "Failed jobs · Research Hub" }] }),
  component: FailedJobs,
  pendingComponent: FailedJobsPending,
})

const COLUMNS = [
  { key: "kind", label: "Job", width: 170 },
  { key: "error", label: "Last error" },
  { key: "attempts", label: "Tries", numeric: true, width: 70 },
  { key: "created", label: "Created", width: 170 },
  { key: "retry", label: "", width: 100 },
]

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Failed jobs</h1>
        <p>
          Background work (emails, embeddings) that failed three times or more.
          Retry once the cause is fixed.
        </p>
      </div>
    </div>
  )
}

/** Shaped like no failed jobs, the usual case. */
function FailedJobsPending() {
  return (
    <PendingPage>
      <Head />
      <EmptyState
        icon="check-circle"
        title={<SkelText>No failed jobs</SkelText>}
        body={<SkelText>Emails and embeddings are going through.</SkelText>}
      />
    </PendingPage>
  )
}

function FailedJobs() {
  const { data: jobs } = useSuspenseQuery(failedJobsQuery)
  const retry = useRetryJob()
  return (
    <>
      <Head />
      {retry.error ? (
        <Notice tone="blocked">
          {isAppError(retry.error)
            ? retry.error.message
            : "The job could not be retried. Try again."}
        </Notice>
      ) : null}
      {jobs.length ? (
        <DataTable
          className="jobs-t"
          columns={COLUMNS}
          rows={jobs.map((j) => ({
            key: j.id,
            kind: jobKindLabel(j.kind),
            error: <span className="jobs-error">{j.lastError ?? "–"}</span>,
            attempts: j.attempts,
            created: formatDateTime(j.createdAt),
            retry: (
              <Button
                size="sm"
                loading={retry.isPending && retry.variables === j.id}
                onClick={() => retry.mutate(j.id)}
              >
                Retry
              </Button>
            ),
          }))}
        />
      ) : (
        <EmptyState
          icon="check-circle"
          title="No failed jobs"
          body="Emails and embeddings are going through."
        />
      )}
    </>
  )
}
