import { createFileRoute } from "@tanstack/react-router"
import { ImportWizard } from "@/features/archive/import-wizard"
import { programsQuery } from "@/features/institutes/setup.queries"

export const Route = createFileRoute("/_app/admin/archive/new")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(programsQuery(context.instituteId)),
  head: () => ({ meta: [{ title: "Import past theses · Research Hub" }] }),
  component: () => (
    <ImportWizard instituteId={Route.useRouteContext().instituteId} />
  ),
})
