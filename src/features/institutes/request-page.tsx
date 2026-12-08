import { Button, JourneyTrack, Notice, PublicHeader } from "@/components/rh"
import type { ReactNode } from "react"

/** Public header with a sign-in button: the frame of every request page. */
export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="pub">
      <PublicHeader
        links={[{ label: "Library", link: { to: "/library" } }]}
        home={{ to: "/" }}
        actions={
          <>
            <Button variant="quiet" link={{ to: "/register" }}>
              Register
            </Button>
            <Button variant="primary" link={{ to: "/sign-in" }}>
              Sign in
            </Button>
          </>
        }
      />
      {children}
    </div>
  )
}

/** The request form page: what happens next on the left, the form on the right. */
export function RequestPage({
  intro,
  children,
}: {
  intro?: ReactNode
  children: ReactNode
}) {
  return (
    <PublicPage>
      <div className="pub-body">
        <aside className="pub-aside">
          <span className="rh-overline">For institutes</span>
          <h1>Bring your institute to Research Hub</h1>
          <p>
            Once KMU approves, your students can register, check their research
            ideas against every KMU thesis, and your supervisors can review them
            online.
          </p>
          {intro ?? (
            <Notice tone="info" title="Before you start">
              Have the authorisation letter from your head of institute ready as
              a PDF. The form takes about 10 minutes.
            </Notice>
          )}
          <JourneyTrack
            steps={[
              { label: "You send this request", state: "current" },
              {
                label: "KMU reviews it",
                meta: "Usually within 5 working days",
                state: "upcoming",
              },
              {
                label: "You set up the institute",
                meta: "Programs and faculty",
                state: "upcoming",
              },
              { label: "Your students join", state: "upcoming" },
            ]}
          />
        </aside>
        {children}
      </div>
    </PublicPage>
  )
}
