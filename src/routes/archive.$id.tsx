import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  RecordMissing,
  RecordPage,
  recordDescription,
} from "@/features/library/record-page"
import { archiveRecordQuery } from "@/features/library/library.queries"

export const Route = createFileRoute("/archive/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(archiveRecordQuery(params.id)),
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} · Research Hub` },
          { name: "description", content: recordDescription(loaderData) },
        ]
      : [{ title: "Not found · Research Hub" }],
  }),
  errorComponent: RecordMissing,
  component: Record,
})

function Record() {
  const { id } = Route.useParams()
  const { data } = useSuspenseQuery(archiveRecordQuery(id))
  return <RecordPage record={data} />
}
