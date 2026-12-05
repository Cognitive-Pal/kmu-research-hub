import { Outlet, createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { AppShell } from "@/components/rh"
import { useSignOut } from "@/features/auth/auth.mutations"
import {
  inboxQuery,
  supervisedQuery,
} from "@/features/supervision/supervision.queries"
import { requireRoleRoute } from "@/lib/guards"
import type { NavItem } from "@/components/rh"

/** Supervisor area: requests, titles to review and my students. */
export const Route = createFileRoute("/_app/supervisor")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["supervisor"]),
  component: SupervisorLayout,
})

function SupervisorLayout() {
  const { session } = Route.useRouteContext()
  const signOut = useSignOut()
  const { data: waiting } = useQuery(inboxQuery("pending"))
  const { data: review } = useQuery(supervisedQuery("review"))
  const nav: Array<{ label?: string; items: Array<NavItem> }> = [
    {
      items: [
        {
          label: "Requests",
          icon: "inbox",
          count: waiting?.length,
          link: { to: "/supervisor", activeOptions: { exact: true } },
        },
        {
          label: "Titles to review",
          icon: "file",
          count: review?.filter((r) => r.stage === "accepted").length,
          link: { to: "/supervisor/review" },
        },
        {
          label: "My students",
          icon: "users",
          link: { to: "/supervisor/students" },
        },
      ],
    },
    {
      label: "Account",
      items: [
        {
          label: "My profile",
          icon: "user",
          link: { to: "/onboarding/profile" },
        },
      ],
    },
  ]
  return (
    <AppShell
      nav={nav}
      user={{ name: session.name, role: "Supervisor" }}
      onSignOut={signOut}
    >
      <Outlet />
    </AppShell>
  )
}
