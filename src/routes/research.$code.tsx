import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import {
  RecordMissing,
  RecordPage,
  recordDescription,
} from "@/features/library/record-page"
import { researchRecordQuery } from "@/features/library/library.queries"

export const Route = createFileRoute("/research/$code")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(researchRecordQuery(params.code)),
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
  const { code } = Route.useParams()
  const { data } = useSuspenseQuery(researchRecordQuery(code))
  return <RecordPage record={data} />
}
