import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import {
  loadTurnstileKey,
  turnstileSiteKeyQuery,
} from "@/features/auth/auth.queries"
import { RequestForm } from "@/features/institutes/request-form"
import { RequestPage } from "@/features/institutes/request-page"
import { useSubmitInstituteRequest } from "@/features/institutes/institutes.mutations"

export const Route = createFileRoute("/institutes/request/")({
  loader: ({ context }) => loadTurnstileKey(context.queryClient),
  head: () => ({
    meta: [{ title: "Bring your institute to Research Hub · Research Hub" }],
  }),
  component: InstituteRequest,
})

function InstituteRequest() {
  const { data: siteKey } = useQuery(turnstileSiteKeyQuery)
  const submit = useSubmitInstituteRequest()
  const navigate = useNavigate()
  return (
    <RequestPage>
      <RequestForm
        siteKey={siteKey}
        submitLabel="Send request to KMU"
        onSubmit={async (input) => {
          const { ref } = await submit.mutateAsync(input)
          await navigate({
            to: "/institutes/request/sent",
            search: { ref, name: input.focal.name, email: input.focal.email },
          })
        }}
      />
    </RequestPage>
  )
}
