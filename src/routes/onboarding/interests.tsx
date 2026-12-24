import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { AuthLayout } from "@/components/app/auth-layout"
import { PendingPage } from "@/components/app/route-states"
import { homePathFor } from "@/domain/home"
import { DirectoryForm } from "@/features/tags/directory-form"
import {
  EMPTY_DIRECTORY_PROFILE,
  myDirectoryProfileQuery,
} from "@/features/tags/tags.queries"
import { requireRoleRoute } from "@/lib/guards"

/** Where the route guard sends a student or supervisor who has no interest or no skill yet. */
export const Route = createFileRoute("/onboarding/interests")({
  beforeLoad: async ({ context, location }) => ({
    session: await requireRoleRoute(context, location, [
      "student",
      "supervisor",
    ]),
  }),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(myDirectoryProfileQuery),
  head: () => ({
    meta: [{ title: "Your interests and skills · Research Hub" }],
  }),
  component: Interests,
  pendingComponent: InterestsPending,
})

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept." wide>
      <div className="auth-form">
        <h1 className="auth-h">What do you work on?</h1>
        <p className="auth-sub">
          Pick your research interests and skills so students and supervisors
          can find you. This takes a minute.
        </p>
        {children}
      </div>
    </AuthLayout>
  )
}

function InterestsPending() {
  return (
    <PendingPage>
      <Layout>
        <DirectoryForm saved={EMPTY_DIRECTORY_PROFILE} submitLabel="Continue" />
      </Layout>
    </PendingPage>
  )
}

function Interests() {
  const { session } = Route.useRouteContext()
  const { data: saved } = useSuspenseQuery(myDirectoryProfileQuery)
  const navigate = useNavigate()
  return (
    <Layout>
      <DirectoryForm
        saved={saved}
        submitLabel="Continue"
        onSaved={() => navigate({ href: homePathFor(session) })}
      />
    </Layout>
  )
}
