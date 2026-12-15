import { useQuery } from "@tanstack/react-query"
import { Button, PublicHeader } from "@/components/rh"
import { homePathFor } from "@/domain/home"
import { sessionQuery } from "@/features/auth/auth.queries"

/** The public header: a way back to your own pages when signed in, otherwise sign in. */
export function LibraryHeader() {
  const { data: session } = useQuery(sessionQuery)
  return (
    <PublicHeader
      home={{ to: "/library" }}
      links={[
        { label: "Library", link: { to: "/library" } },
        { label: "People", link: { to: "/people" } },
      ]}
      actions={
        session ? (
          <Button href={homePathFor(session)}>My Research Hub</Button>
        ) : (
          <>
            <Button variant="quiet" link={{ to: "/register" }}>
              Register
            </Button>
            <Button variant="primary" link={{ to: "/sign-in" }}>
              Sign in
            </Button>
          </>
        )
      }
    />
  )
}
