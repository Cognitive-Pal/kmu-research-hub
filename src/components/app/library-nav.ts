import type { NavItem } from "@/components/rh"

/** The public library, reachable from every dashboard. */
export const LIBRARY_NAV: NavItem = {
  label: "Library",
  icon: "library",
  link: { to: "/library" },
}
