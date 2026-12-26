import { createFileRoute, redirect } from "@tanstack/react-router"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { z } from "zod"
import { Button, Notice } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { DEFAULT_RULES, pickClientRules } from "@/domain/rules"
import { ResearchEditor } from "@/features/research/research-editor"
import { ResearchPageSkeleton } from "@/features/research/research-page"
import { SAMPLE_SUPERVISORS } from "@/features/research/research-samples"
import {
  myResearchQuery,
  newResearchOptionsQuery,
} from "@/features/research/research.queries"

/** A new idea. A student with research in progress is taken to it instead. */
export const Route = createFileRoute("/_app/_student/my-research/new")({
  staticData: { crumbs: ["My research", "Submit a title"] },
  // "Submit this title" on the title test brings the tested title and keywords along.
  validateSearch: z.object({
    title: z.string().max(300).optional().catch(undefined),
    keywords: z.array(z.string().max(40)).max(10).optional().catch(undefined),
  }),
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
  pendingComponent: NewResearchPending,
})

/** A student whose research the home page already loaded is about to be taken to it. */
function NewResearchPending() {
  const mine = useQueryClient().getQueryData(myResearchQuery.queryKey)
  if (mine?.research) return <ResearchPageSkeleton />
  return (
    <PendingPage>
      <Head />
      <ResearchEditor
        mode="new"
        supervisors={SAMPLE_SUPERVISORS}
        rules={pickClientRules(DEFAULT_RULES)}
      />
    </PendingPage>
  )
}

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Submit your research idea</h1>
        <p>
          Press Check title to compare your idea with every thesis KMU has on
          record. Nothing is sent until you press Send.
        </p>
      </div>
    </div>
  )
}

function NewResearch() {
  const { data } = useSuspenseQuery(newResearchOptionsQuery)
  const tested = Route.useSearch()
  return (
    <>
      <Head />
      {data.blocker === null ? (
        <ResearchEditor
          mode="new"
          start={tested}
          supervisors={data.supervisors}
          rules={data.rules}
        />
      ) : data.blocker === "details" ? (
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
          joined. You can still test title similarity.
        </Notice>
      ) : (
        <Notice
          tone="review"
          title="Your institute has not joined Research Hub yet"
          action={
            <Button size="sm" link={{ to: "/register/academic" }}>
              Check details
            </Button>
          }
        >
          You can send research once your institute joins. If it already has,
          pick it in your academic details. You can still test title similarity.
        </Notice>
      )}
    </>
  )
}
