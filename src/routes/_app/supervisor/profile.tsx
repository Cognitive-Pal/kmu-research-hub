import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Notice } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { supervisorProfileQuery } from "@/features/onboarding/onboarding.queries"
import {
  SUPERVISOR_PROFILE_INTRO,
  SupervisorProfileForm,
  SupervisorProfileSkeleton,
} from "@/features/onboarding/supervisor-profile-form"
import { myDirectoryProfileQuery } from "@/features/tags/tags.queries"

export const Route = createFileRoute("/_app/supervisor/profile")({
  staticData: { crumbs: ["Account", "My profile"] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(supervisorProfileQuery),
      queryClient.ensureQueryData(myDirectoryProfileQuery),
    ]),
  head: () => ({ meta: [{ title: "My profile · Research Hub" }] }),
  component: Profile,
  pendingComponent: ProfilePending,
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>My profile</h1>
        <p>{SUPERVISOR_PROFILE_INTRO}</p>
      </div>
    </div>
  )
}

function ProfilePending() {
  return (
    <PendingPage>
      <Head />
      <div className="prof-page">
        <SupervisorProfileSkeleton submitLabel="Save profile" />
      </div>
    </PendingPage>
  )
}

function Profile() {
  const { data: saved } = useSuspenseQuery(supervisorProfileQuery)
  const { data: savedDirectory } = useSuspenseQuery(myDirectoryProfileQuery)
  const [done, setDone] = useState(false)
  return (
    <>
      <Head />
      <div className="prof-page">
        {done && <Notice tone="success">Profile saved.</Notice>}
        <SupervisorProfileForm
          saved={saved}
          savedDirectory={savedDirectory}
          submitLabel="Save profile"
          onSaved={() => setDone(true)}
        />
      </div>
    </>
  )
}
