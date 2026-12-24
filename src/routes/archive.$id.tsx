import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { RecordMissing, RecordPage } from "@/features/library/record-page"
import { RecordPageSkeleton } from "@/features/library/record-skeleton"
import { recordDescription } from "@/features/library/record-description"
import { orNotFound } from "@/lib/or-not-found"
import { archiveRecordQuery } from "@/features/library/library.queries"

export const Route = createFileRoute("/archive/$id")({
  loader: ({ context, params }) =>
    orNotFound(
      context.queryClient.ensureQueryData(archiveRecordQuery(params.id))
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
  pendingComponent: () => <RecordPageSkeleton id={Route.useParams().id} />,
})

function Record() {
  const { id } = Route.useParams()
  const { data } = useSuspenseQuery(archiveRecordQuery(id))
  return <RecordPage record={data} />
}
