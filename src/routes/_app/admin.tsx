import { Outlet, createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { AppShell, SkelText, SkeletonScope } from "@/components/rh"
import { PendingOutlet } from "@/components/app/route-states"
import { instituteIdsFor } from "@/domain/authz"
import { LIBRARY_NAV } from "@/components/app/library-nav"
import { useSignOut } from "@/features/auth/auth.mutations"
import { adminInstituteQuery } from "@/features/supervisors/supervisors.queries"
import { requireRoleRoute } from "@/lib/guards"
import type { NavItem } from "@/components/rh"

const NAV: Array<{ label?: string; items: Array<NavItem> }> = [
  {
    items: [
      {
        label: "Dashboard",
        icon: "home",
        link: { to: "/admin", activeOptions: { exact: true } },
      },
      {
        label: "Supervisors",
        icon: "users",
        link: { to: "/admin/supervisors" },
      },
      {
        label: "Approvals",
        icon: "shield",
        link: { to: "/admin/approvals" },
      },
      LIBRARY_NAV,
    ],
  },
  {
    label: "Archive",
    items: [
      { label: "Past theses", icon: "library", link: { to: "/admin/archive" } },
    ],
  },
  {
    label: "Settings",
    items: [
      { label: "Programs", icon: "cap", link: { to: "/admin/programs" } },
      {
        label: "Institute profile",
        icon: "building",
        link: { to: "/admin/profile" },
      },
      { label: "Audit log", icon: "table", link: { to: "/admin/audit" } },
    ],
  },
]

/** Institute admin area. An admin of several institutes works on the first one for now. */
export const Route = createFileRoute("/_app/admin")({
  beforeLoad: async ({ context, location }) => {
    const s = await requireRoleRoute(context, location, ["institute_admin"])
    return { instituteId: instituteIdsFor(s, "institute_admin")[0]! }
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(
      adminInstituteQuery(context.instituteId)
    ),
  component: AdminLayout,
  pendingComponent: AdminLayoutPending,
})

/** First visit to the admin area: the shell at once, the page being opened as a skeleton. */
function AdminLayoutPending() {
  const { session } = Route.useRouteContext()
  return (
    <AppShell
      nav={NAV}
      user={{
        name: session.name,
        role: (
          <SkeletonScope>
            <SkelText>Admin · IPMR</SkelText>
          </SkeletonScope>
        ),
      }}
    >
      <PendingOutlet />
    </AppShell>
  )
}

function AdminLayout() {
  const { instituteId, session } = Route.useRouteContext()
  const { data: inst } = useSuspenseQuery(adminInstituteQuery(instituteId))
  const signOut = useSignOut()
  return (
    <AppShell
      nav={NAV}
      user={{ name: session.name, role: `Admin · ${inst.code}` }}
      signOut={signOut}
    >
      <Outlet />
    </AppShell>
  )
}
