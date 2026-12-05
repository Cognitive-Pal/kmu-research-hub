import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { z } from "zod"
import { turnstileSiteKeyQuery } from "@/features/auth/auth.queries"
import { EmptyState, Notice } from "@/components/rh"
import { RequestForm } from "@/features/institutes/request-form"
import { RequestPage } from "@/features/institutes/request-page"
import { useResubmitInstituteRequest } from "@/features/institutes/institutes.mutations"
import { requestForChangesQuery } from "@/features/institutes/institutes.queries"

export const Route = createFileRoute("/institutes/request/$ref")({
  validateSearch: z.object({ token: z.string().max(200).catch("") }),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(turnstileSiteKeyQuery),
  head: () => ({ meta: [{ title: "Update your request · Research Hub" }] }),
  component: RequestChanges,
})

function RequestChanges() {
  const { ref } = Route.useParams()
  const { token } = Route.useSearch()
  const { data: siteKey } = useSuspenseQuery(turnstileSiteKeyQuery)
  const request = useQuery({
    ...requestForChangesQuery(ref, token),
    enabled: !!token,
  })
  const resubmit = useResubmitInstituteRequest()
  const navigate = useNavigate()

  if (!token || request.isError)
    return (
      <RequestPage intro={<span />}>
        <EmptyState
          icon="lock"
          title="This link does not work any more"
          body="It may have been used already. Ask KMU to send a new one."
        />
      </RequestPage>
    )
  if (!request.data) return <RequestPage>{null}</RequestPage>

  const { input, note, letterName } = request.data
  return (
    <RequestPage
      intro={
        <Notice tone="review" title="KMU asks for changes">
          {note}
        </Notice>
      }
    >
      <RequestForm
        siteKey={siteKey}
        initial={{ ...input, affiliationNumber: input.affiliationNumber ?? "" }}
        letterName={letterName}
        submitLabel="Send the updated request"
        onSubmit={async (data) => {
          await resubmit.mutateAsync({ ref, token, request: data })
          await navigate({
            to: "/institutes/request/sent",
            search: { ref, name: data.focal.name, email: data.focal.email },
          })
        }}
      />
    </RequestPage>
  )
}
