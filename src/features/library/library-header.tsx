import { useQuery } from "@tanstack/react-query"
import { Button, PublicHeader } from "@/components/rh"
import { homePathFor } from "@/domain/home"
import { sessionQuery } from "@/features/auth/auth.queries"
import type { PublicHeaderProps } from "@/components/rh"

const LINKS: PublicHeaderProps["links"] = [
  { label: "Library", icon: "library", link: { to: "/library" } },
  { label: "People", icon: "users", link: { to: "/people" } },
]

/** The public header: a way back to your dashboard when signed in, otherwise sign in. */
export function LibraryHeader({ bare }: { bare?: boolean }) {
  const { data: session } = useQuery(sessionQuery)
  return (
    <PublicHeader
      home={{ to: "/" }}
      bare={bare}
      links={
        bare
          ? [
              {
                label: "Home",
                icon: "home",
                link: { to: "/", activeOptions: { exact: true } },
              },
              ...LINKS,
            ]
          : LINKS.map(({ label, link }) => ({ label, link }))
      }
      actions={
        session ? (
          <Button href={homePathFor(session)}>My dashboard</Button>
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
