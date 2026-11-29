import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, MobileTopBar, Notice, Panel } from "@/components/rh"
import { hasRole } from "@/domain/authz"
import { useSignOut } from "@/features/auth/auth.mutations"
import { studentHomeQuery } from "@/features/registration/registration.queries"

export const Route = createFileRoute("/_app/home")({
  loader: ({ context }) =>
    hasRole(context.session, "student")
      ? context.queryClient.ensureQueryData(studentHomeQuery)
      : null,
  head: () => ({ meta: [{ title: "Home · Research Hub" }] }),
  component: Home,
})

function Home() {
  const { session } = Route.useRouteContext()
  const signOut = useSignOut()
  const firstName = session.name.split(" ")[0]
  return (
    <>
      <MobileTopBar
        right={
          <Button variant="quiet" icon="logout" iconOnly onClick={signOut}>
            Sign out
          </Button>
        }
      />
      <main className="app-page">
        <div className="auth-form app-page__narrow">
          <h1 className="auth-h">Assalam-o-Alaikum, {firstName}</h1>
          {hasRole(session, "student") ? <StudentStatus /> : null}
          {hasRole(session, "supervisor") ? (
            <Panel title="Your supervisor profile">
              <p className="auth-small">
                Students read it when they choose a supervisor. Supervision
                requests open here soon.
              </p>
              <Button size="sm" link={{ to: "/onboarding/profile" }}>
                Edit my profile
              </Button>
            </Panel>
          ) : null}
        </div>
      </main>
    </>
  )
}

function StudentStatus() {
  const { data: home } = useSuspenseQuery(studentHomeQuery)
  if (!home.detailsDone)
    return (
      <Notice
        tone="review"
        title="Add your academic details"
        action={
          <Button
            variant="primary"
            size="sm"
            link={{ to: "/register/academic" }}
          >
            Continue
          </Button>
        }
      >
        Your supervisor needs them to confirm you are their student.
      </Notice>
    )
  return (
    <Panel title="Your account">
      <p>
        {home.programName}
        {home.semester ? `, semester ${home.semester}` : ""}
      </p>
      <p className="auth-small">{home.instituteName}</p>
      {home.limited ? (
        <Notice tone="review" title="Your institute has not joined yet">
          You can search the library and test titles. Sending a title to a
          supervisor waits until your institute joins.
        </Notice>
      ) : null}
      <Button size="sm" link={{ to: "/profile" }}>
        {home.confirmedOnce ? "View my details" : "Edit my details"}
      </Button>
    </Panel>
  )
}
