import { Outlet, createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { AppShell } from "@/components/rh"
import { LIBRARY_NAV } from "@/components/app/library-nav"
import { useSignOut } from "@/features/auth/auth.mutations"
import { institutesQuery } from "@/features/institutes/institutes.queries"
import { requireRoleRoute } from "@/lib/guards"
import type { NavItem } from "@/components/rh"

/** KMU admin area: institutes, requests and the university rules. */
export const Route = createFileRoute("/_app/kmu")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["kmu_admin"]),
  // No skeleton of its own (it would be the generic one): the page's skeleton shows inside it.
  pendingMs: Infinity,
  wrapInSuspense: false,
  component: KmuLayout,
})

function KmuLayout() {
  const { session } = Route.useRouteContext()
  const { data } = useQuery(institutesQuery())
  const signOut = useSignOut()
  const nav: Array<{ label?: string; items: Array<NavItem> }> = [
    {
      items: [
        {
          label: "Dashboard",
          icon: "home",
          count: data?.counts.requested,
          link: { to: "/kmu/institutes" },
        },
        {
          label: "University rules",
          icon: "sliders",
          link: { to: "/kmu/rules" },
        },
        {
          label: "Interests and skills",
          icon: "layers",
          link: { to: "/kmu/tags" },
        },
        LIBRARY_NAV,
      ],
    },
    {
      label: "Operations",
      items: [
        { label: "Audit log", icon: "table", link: { to: "/kmu/audit" } },
      ],
    },
  ]
  return (
    <AppShell
      nav={nav}
      user={{ name: session.name, role: "KMU admin" }}
      signOut={signOut}
    >
      <Outlet />
    </AppShell>
  )
}
