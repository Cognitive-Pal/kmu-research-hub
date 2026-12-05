import { createFileRoute } from "@tanstack/react-router"
import { ImportDetail } from "@/features/archive/import-detail"
import { archiveImportQuery } from "@/features/archive/archive.queries"

export const Route = createFileRoute("/_app/admin/archive/$importId")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(archiveImportQuery(params.importId)),
  head: () => ({ meta: [{ title: "Archive import · Research Hub" }] }),
  component: () => <ImportDetail importId={Route.useParams().importId} />,
})
