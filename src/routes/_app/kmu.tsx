import { Outlet, createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { AppShell } from "@/components/rh"
import { useSignOut } from "@/features/auth/auth.mutations"
import { institutesQuery } from "@/features/institutes/institutes.queries"
import { requireRoleRoute } from "@/lib/guards"
import type { NavItem } from "@/components/rh"

/** KMU admin area: institutes, requests and the university rules. */
export const Route = createFileRoute("/_app/kmu")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["kmu_admin"]),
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
          label: "Institutes",
          icon: "building",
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
      ],
    },
    {
      label: "Operations",
      items: [
        { label: "Audit log", icon: "table", link: { to: "/kmu/audit" } },
        {
          label: "Failed automatic tasks",
          icon: "alert",
          link: { to: "/kmu/ops" },
        },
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
