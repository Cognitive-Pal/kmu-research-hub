import { Outlet, createFileRoute } from "@tanstack/react-router"
import { AppShell } from "@/components/rh"
import { LIBRARY_NAV } from "@/components/app/library-nav"
import { hasRole } from "@/domain/authz"
import { useSignOut } from "@/features/auth/auth.mutations"
import { useSupervisorNav } from "@/features/supervision/supervisor-nav"
import { requireRoleRoute } from "@/lib/guards"
import type { NavSections } from "@/features/supervision/supervisor-nav"

const OUTSIDE_NAV: NavSections = [
  {
    items: [
      {
        label: "Dashboard",
        icon: "home",
        link: { to: "/co-supervised" },
      },
      LIBRARY_NAV,
    ],
  },
]

/** Research the viewer co-supervises: KMU supervisors and co-supervisors from outside KMU. */
export const Route = createFileRoute("/_app/co-supervised")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, [
      "supervisor",
      "external_cosupervisor",
    ]),
  // No skeleton of its own (it would be the generic one): the page's skeleton shows inside it.
  pendingMs: Infinity,
  wrapInSuspense: false,
  component: CoSupervisedLayout,
})

function CoSupervisedLayout() {
  const { session } = Route.useRouteContext()
  return hasRole(session, "supervisor") ? (
    <SupervisorShell name={session.name} />
  ) : (
    <Shell name={session.name} role="Co-supervisor" nav={OUTSIDE_NAV} />
  )
}

/** A KMU supervisor keeps their usual navigation here. */
function SupervisorShell({ name }: { name: string }) {
  return <Shell name={name} role="Supervisor" nav={useSupervisorNav()} />
}

function Shell({
  name,
  role,
  nav,
}: {
  name: string
  role: string
  nav: NavSections
}) {
  const signOut = useSignOut()
  return (
    <AppShell nav={nav} user={{ name, role }} signOut={signOut}>
      <Outlet />
    </AppShell>
  )
}
