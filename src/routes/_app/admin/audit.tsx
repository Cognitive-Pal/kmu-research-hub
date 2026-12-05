import { createFileRoute } from "@tanstack/react-router"
import { AuditLogView } from "@/features/ops/audit-log-view"
import { auditLogQuery } from "@/features/ops/ops.queries"

export const Route = createFileRoute("/_app/admin/audit")({
  loader: ({ context }) =>
    context.queryClient.ensureInfiniteQueryData(auditLogQuery({})),
  head: () => ({ meta: [{ title: "Audit log · Research Hub" }] }),
  component: AdminAudit,
})

function AdminAudit() {
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Audit log</h1>
          <p>Every change people made at your institute.</p>
        </div>
      </div>
      <AuditLogView />
    </>
  )
}
