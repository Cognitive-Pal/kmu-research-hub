import { Outlet, createFileRoute } from "@tanstack/react-router"
import { AppShell, BottomNav } from "@/components/rh"
import { useSignOut } from "@/features/auth/auth.mutations"
import { requireRoleRoute } from "@/lib/guards"
import type { NavItem } from "@/components/rh"

const NAV: Array<{ label?: string; items: Array<NavItem> }> = [
  {
    items: [
      { label: "Home", icon: "home", link: { to: "/home" } },
      { label: "My research", icon: "file", link: { to: "/my-research/new" } },
      { label: "Test a title", icon: "search", link: { to: "/test-a-title" } },
      { label: "Invitations", icon: "mail", link: { to: "/invitations" } },
    ],
  },
  {
    label: "Account",
    items: [{ label: "My details", icon: "user", link: { to: "/profile" } }],
  },
]

/** The phone bar has four places (design system); Test a title stays on the home card. */
const PHONE_NAV = NAV.flatMap((s) => s.items).filter(
  (i) => i.label !== "Test a title"
)

/** Student pages: home, the research itself, test a title and academic details. */
export const Route = createFileRoute("/_app/_student")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["student"]),
  component: StudentLayout,
})

function StudentLayout() {
  const { session } = Route.useRouteContext()
  const signOut = useSignOut()
  return (
    <div className="student-shell">
      <AppShell
        nav={NAV}
        user={{ name: session.name, role: "Student" }}
        onSignOut={signOut}
      >
        <Outlet />
      </AppShell>
      <div className="student-bnav">
        <BottomNav items={PHONE_NAV} />
      </div>
    </div>
  )
}
