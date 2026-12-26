import { Outlet, createFileRoute } from "@tanstack/react-router"
import { AppShell } from "@/components/rh"
import { useSignOut } from "@/features/auth/auth.mutations"
import { useSupervisorNav } from "@/features/supervision/supervisor-nav"
import { requireRoleRoute } from "@/lib/guards"

/** Supervisor area: requests, titles to review and my students. */
export const Route = createFileRoute("/_app/supervisor")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["supervisor"]),
  // No skeleton of its own (it would be the generic one): the page's skeleton shows inside it.
  pendingMs: Infinity,
  wrapInSuspense: false,
  component: SupervisorLayout,
})

function SupervisorLayout() {
  const { session } = Route.useRouteContext()
  const signOut = useSignOut()
  const nav = useSupervisorNav()
  return (
    <AppShell
      nav={nav}
      user={{ name: session.name, role: "Supervisor" }}
      signOut={signOut}
    >
      <Outlet />
    </AppShell>
  )
}
