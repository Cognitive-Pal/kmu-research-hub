import { createFileRoute, redirect } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import {
  ResearchEditor,
  ResearchEditorSkeleton,
} from "@/features/research/research-editor"
import { newResearchOptionsQuery } from "@/features/research/research.queries"

/** A new idea. A student with research in progress is taken to it instead. */
export const Route = createFileRoute("/_app/_student/my-research/new")({
  staticData: { crumbs: ["My research", "Submit a title"] },
  loader: async ({ context }) => {
    const o = await context.queryClient.ensureQueryData(newResearchOptionsQuery)
    if (o.activeResearchId)
      throw redirect({
        to: "/my-research/$id",
        params: { id: o.activeResearchId },
      })
  },
  head: () => ({ meta: [{ title: "Submit a title · Research Hub" }] }),
  component: NewResearch,
  pendingComponent: () => (
    <PendingPage>
      <Head />
      <ResearchEditorSkeleton mode="new" />
    </PendingPage>
  ),
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Submit your research idea</h1>
        <p>
          Your idea is checked against every thesis KMU has on record while you
          type. Nothing is sent until you press Send.
        </p>
      </div>
    </div>
  )
}

function NewResearch() {
  const { data } = useSuspenseQuery(newResearchOptionsQuery)
  return (
    <>
      <Head />
      {data.canSubmit ? (
        <ResearchEditor
          mode="new"
          supervisors={data.supervisors}
          rules={data.rules}
        />
      ) : (
        <Notice
          tone="review"
          title="Add your academic details first"
          action={
            <Button size="sm" link={{ to: "/register/academic" }}>
              Add details
            </Button>
          }
        >
          Research Hub takes research from students of institutes that have
          joined. You can still test a title.
        </Notice>
      )}
    </>
  )
}
