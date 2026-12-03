import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { RequestForm } from "@/features/institutes/request-form"
import { RequestPage } from "@/features/institutes/request-page"
import { useSubmitInstituteRequest } from "@/features/institutes/institutes.mutations"
import { turnstileSiteKeyQuery } from "@/features/institutes/institutes.queries"

export const Route = createFileRoute("/institutes/request/")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(turnstileSiteKeyQuery),
  head: () => ({
    meta: [{ title: "Bring your institute to Research Hub · Research Hub" }],
  }),
  component: InstituteRequest,
})

function InstituteRequest() {
  const { data: siteKey } = useSuspenseQuery(turnstileSiteKeyQuery)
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
