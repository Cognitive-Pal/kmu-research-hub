import { useQuery } from "@tanstack/react-query"
import { LIBRARY_NAV } from "@/components/app/library-nav"
import { inboxQuery, supervisedQuery } from "./supervision.queries"
import type { NavItem } from "@/components/rh"

export type NavSections = Array<{ label?: string; items: Array<NavItem> }>

/** The supervisor's side navigation, with waiting counts. Shared by the supervisor and co-supervised areas. */
export function useSupervisorNav(): NavSections {
  const { data: waiting } = useQuery(inboxQuery("pending"))
  const { data: review } = useQuery(supervisedQuery("review"))
  return [
    {
      items: [
        {
          label: "Dashboard",
          icon: "home",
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
        {
          label: "Co-supervised",
          icon: "layers",
          link: { to: "/co-supervised" },
        },
        LIBRARY_NAV,
      ],
    },
    {
      label: "Account",
      items: [
        {
          label: "My profile",
          icon: "user",
          link: { to: "/supervisor/profile" },
        },
      ],
    },
  ]
}
