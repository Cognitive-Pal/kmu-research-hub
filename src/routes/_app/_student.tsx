import { Outlet, createFileRoute } from "@tanstack/react-router"
import { AppShell, BottomNav } from "@/components/rh"
import { LIBRARY_NAV } from "@/components/app/library-nav"
import { useSignOut } from "@/features/auth/auth.mutations"
import { requireRoleRoute } from "@/lib/guards"
import type { NavItem } from "@/components/rh"

const TEST_TITLE = "Test title similarity"

const NAV: Array<{ label?: string; items: Array<NavItem> }> = [
  {
    items: [
      { label: "Dashboard", icon: "home", link: { to: "/home" } },
      { label: "My research", icon: "file", link: { to: "/my-research/new" } },
      {
        label: TEST_TITLE,
        icon: "search",
        link: { to: "/test-a-title" },
      },
      LIBRARY_NAV,
      { label: "Invitations", icon: "mail", link: { to: "/invitations" } },
    ],
  },
  {
    label: "Account",
    items: [{ label: "My details", icon: "user", link: { to: "/profile" } }],
  },
]

/** The phone bar has no room for the title test; it stays on the dashboard card. */
const PHONE_NAV = NAV.flatMap((s) => s.items).filter(
  (i) => i.label !== TEST_TITLE
)

/** Student pages: dashboard, the research itself, the title test and academic details. */
export const Route = createFileRoute("/_app/_student")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["student"]),
  // No skeleton of its own (it would be the generic one): the page's skeleton shows inside it.
  pendingMs: Infinity,
  wrapInSuspense: false,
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
        signOut={signOut}
      >
        <Outlet />
      </AppShell>
      <div className="student-bnav">
        <BottomNav items={PHONE_NAV} />
      </div>
    </div>
  )
}
