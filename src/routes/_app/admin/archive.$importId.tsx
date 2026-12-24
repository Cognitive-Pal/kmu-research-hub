import { createFileRoute } from "@tanstack/react-router"
import { PendingPage } from "@/components/app/route-states"
import {
  ImportDetail,
  ImportDetailView,
  sampleImport,
} from "@/features/archive/import-detail"
import { archiveImportQuery } from "@/features/archive/archive.queries"

export const Route = createFileRoute("/_app/admin/archive/$importId")({
  staticData: { crumbs: ["Archive", "Import"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(archiveImportQuery(params.importId)),
  head: () => ({ meta: [{ title: "Archive import · Research Hub" }] }),
  component: () => <ImportDetail importId={Route.useParams().importId} />,
  pendingComponent: () => (
    <PendingPage>
      <ImportDetailView imp={sampleImport(Route.useParams().importId)} />
    </PendingPage>
  ),
})
