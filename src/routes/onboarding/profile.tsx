import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { AuthLayout } from "@/components/app/auth-layout"
import { supervisorProfileQuery } from "@/features/onboarding/onboarding.queries"
import {
  SUPERVISOR_PROFILE_INTRO,
  SupervisorProfileForm,
  SupervisorProfileSkeleton,
} from "@/features/onboarding/supervisor-profile-form"
import {
  SUPERVISOR_PITCH,
  SupervisorTrack,
} from "@/features/onboarding/supervisor-track"
import { myDirectoryProfileQuery } from "@/features/tags/tags.queries"
import { requireRoleRoute } from "@/lib/guards"

/** First-time supervisor profile. Later edits happen at /supervisor/profile. */
export const Route = createFileRoute("/onboarding/profile")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["supervisor"]),
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(supervisorProfileQuery),
      queryClient.ensureQueryData(myDirectoryProfileQuery),
    ]),
  head: () => ({ meta: [{ title: "Your profile · Research Hub" }] }),
  component: SupervisorProfile,
  pendingComponent: SupervisorProfilePending,
})

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AuthLayout
      pitch={SUPERVISOR_PITCH}
      side={<SupervisorTrack via="invitation" current="profile" />}
      wide
    >
      <h1 className="auth-h">Tell students about your work</h1>
      <p className="auth-sub">{SUPERVISOR_PROFILE_INTRO}</p>
      {children}
    </AuthLayout>
  )
}

function SupervisorProfilePending() {
  return (
    <PendingPage>
      <Layout>
        <SupervisorProfileSkeleton
          secondary="Skip for now"
          submitLabel="Save and open requests"
        />
      </Layout>
    </PendingPage>
  )
}

function SupervisorProfile() {
  const { data: saved } = useSuspenseQuery(supervisorProfileQuery)
  const { data: savedDirectory } = useSuspenseQuery(myDirectoryProfileQuery)
  const navigate = useNavigate()
  const home = () => navigate({ to: "/supervisor" })
  return (
    <Layout>
      <SupervisorProfileForm
        saved={saved}
        savedDirectory={savedDirectory}
        secondary={
          <Button variant="quiet" onClick={home}>
            {saved.completed ? "Cancel" : "Skip for now"}
          </Button>
        }
        submitLabel={
          saved.completed ? "Save profile" : "Save and open requests"
        }
        onSaved={home}
      />
    </Layout>
  )
}
