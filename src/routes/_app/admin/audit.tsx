import { createFileRoute } from "@tanstack/react-router"
import { PendingPage } from "@/components/app/route-states"
import { AuditLogSkeleton, AuditLogView } from "@/features/ops/audit-log-view"
import { auditLogQuery } from "@/features/ops/ops.queries"

export const Route = createFileRoute("/_app/admin/audit")({
  staticData: { crumbs: ["Settings", "Audit log"] },
  loader: ({ context }) =>
    context.queryClient.ensureInfiniteQueryData(auditLogQuery({})),
  head: () => ({ meta: [{ title: "Audit log · Research Hub" }] }),
  component: AdminAudit,
  pendingComponent: () => (
    <PendingPage>
      <Head />
      <AuditLogSkeleton />
    </PendingPage>
  ),
})

function AdminAudit() {
  return (
    <>
      <Head />
      <AuditLogView />
    </>
  )
}

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Audit log</h1>
        <p>Every change people made at your institute.</p>
      </div>
    </div>
  )
}
