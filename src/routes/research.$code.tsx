import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { RecordMissing, RecordPage } from "@/features/library/record-page"
import { RecordPageSkeleton } from "@/features/library/record-skeleton"
import { recordDescription } from "@/features/library/record-description"
import { orNotFound } from "@/lib/or-not-found"
import { researchRecordQuery } from "@/features/library/library.queries"

export const Route = createFileRoute("/research/$code")({
  loader: ({ context, params }) =>
    orNotFound(
      context.queryClient.ensureQueryData(researchRecordQuery(params.code))
    ),
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} · Research Hub` },
          { name: "description", content: recordDescription(loaderData) },
        ]
      : [{ title: "Not found · Research Hub" }],
  }),
  notFoundComponent: RecordMissing,
  errorComponent: RecordMissing,
  component: Record,
  pendingComponent: () => <RecordPageSkeleton code={Route.useParams().code} />,
})

function Record() {
  const { code } = Route.useParams()
  const { data } = useSuspenseQuery(researchRecordQuery(code))
  return <RecordPage record={data} />
}
