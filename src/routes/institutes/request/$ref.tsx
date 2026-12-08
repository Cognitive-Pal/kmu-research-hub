import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { z } from "zod"
import {
  loadTurnstileKey,
  turnstileSiteKeyQuery,
} from "@/features/auth/auth.queries"
import { EmptyState, Notice, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { RequestForm } from "@/features/institutes/request-form"
import { RequestPage } from "@/features/institutes/request-page"
import { useResubmitInstituteRequest } from "@/features/institutes/institutes.mutations"
import { requestForChangesQuery } from "@/features/institutes/institutes.queries"

export const Route = createFileRoute("/institutes/request/$ref")({
  validateSearch: z.object({ token: z.string().max(200).catch("") }),
  loader: ({ context }) => loadTurnstileKey(context.queryClient),
  head: () => ({ meta: [{ title: "Update your request · Research Hub" }] }),
  component: RequestChanges,
})

/** While the request loads: KMU's note and the form, shaped as they will appear. */
function RequestChangesPending() {
  return (
    <RequestPage
      intro={
        <Notice tone="review" title="KMU asks for changes">
          <SkelText>
            Please attach the signed authorisation letter and correct the
            affiliation number.
          </SkelText>
        </Notice>
      }
    >
      <PendingPage>
        <div className="rh-skel-controls">
          <RequestForm
            siteKey={undefined}
            submitLabel="Send the updated request"
            onSubmit={async () => {}}
          />
        </div>
      </PendingPage>
    </RequestPage>
  )
}

function RequestChanges() {
  const { ref } = Route.useParams()
  const { token } = Route.useSearch()
  const { data: siteKey } = useQuery(turnstileSiteKeyQuery)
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
  if (!request.data) return <RequestChangesPending />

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
