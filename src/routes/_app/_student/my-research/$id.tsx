import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  ResearchPage,
  ResearchPageSkeleton,
} from "@/features/research/research-page"
import { researchViewQuery } from "@/features/research/research.queries"

export const Route = createFileRoute("/_app/_student/my-research/$id")({
  staticData: { crumbs: ["My research"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(researchViewQuery(params.id)),
  head: () => ({ meta: [{ title: "My research · Research Hub" }] }),
  component: Research,
  pendingComponent: ResearchPagePending,
})

/** The home page may already know this research. */
function ResearchPagePending() {
  return <ResearchPageSkeleton id={Route.useParams().id} />
}

function Research() {
  const { id } = Route.useParams()
  const { data: view } = useSuspenseQuery(researchViewQuery(id))
  return <ResearchPage view={view} />
}
