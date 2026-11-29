import { createFileRoute } from "@tanstack/react-router"
import { Button } from "@/components/rh"
import { useSignOut } from "@/features/auth/auth.mutations"

export const Route = createFileRoute("/_app/home")({
  head: () => ({ meta: [{ title: "Home · Research Hub" }] }),
  component: Home,
})

function Home() {
  const { session } = Route.useRouteContext()
  const signOut = useSignOut()
  const firstName = session.name.split(" ")[0]
  return (
    <main className="rh-content">
      <h1 className="rh-page-title">Assalam-o-Alaikum, {firstName}</h1>
      <Button variant="quiet" icon="logout" onClick={signOut}>
        Sign out
      </Button>
    </main>
  )
}
