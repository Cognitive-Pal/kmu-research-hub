import { createFileRoute } from "@tanstack/react-router"
import { PendingPage } from "@/components/app/route-states"
import {
  ImportWizard,
  ImportWizardView,
} from "@/features/archive/import-wizard"
import { adminInstituteQuery } from "@/features/supervisors/supervisors.queries"

export const Route = createFileRoute("/_app/admin/archive/new")({
  staticData: { crumbs: ["Archive", "Import theses"] },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(
      adminInstituteQuery(context.instituteId)
    ),
  head: () => ({ meta: [{ title: "Import past theses · Research Hub" }] }),
  component: () => (
    <ImportWizard instituteId={Route.useRouteContext().instituteId} />
  ),
  // The first step needs no data: the wizard itself, before the institute arrives.
  pendingComponent: () => (
    <PendingPage>
      <ImportWizardView
        instituteId={Route.useRouteContext().instituteId}
        institute={{ code: "", name: "" }}
      />
    </PendingPage>
  ),
})
