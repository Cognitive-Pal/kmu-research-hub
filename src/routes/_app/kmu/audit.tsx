import { createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { institutesQuery } from "@/features/institutes/institutes.queries"
import { PendingPage } from "@/components/app/route-states"
import { AuditLogSkeleton, AuditLogView } from "@/features/ops/audit-log-view"
import { auditLogQuery } from "@/features/ops/ops.queries"

export const Route = createFileRoute("/_app/kmu/audit")({
  staticData: { crumbs: ["Operations", "Audit log"] },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureInfiniteQueryData(auditLogQuery({})),
      context.queryClient.ensureQueryData(institutesQuery()),
    ]),
  head: () => ({ meta: [{ title: "Audit log · Research Hub" }] }),
  component: KmuAudit,
  pendingComponent: () => (
    <PendingPage>
      <Head />
      <AuditLogSkeleton withInstitute />
    </PendingPage>
  ),
})

function KmuAudit() {
  const { data } = useQuery(institutesQuery())
  return (
    <>
      <Head />
      <AuditLogView institutes={data?.institutes ?? []} />
    </>
  )
}

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Audit log</h1>
        <p>Every change people made, across all institutes.</p>
      </div>
    </div>
  )
}
