import { hasRole } from "./authz"
import type { Role, Viewer } from "./authz"

/** The ways to sign in, one tab each on the sign-in page. */
export const SIGN_IN_ROLES = [
  "student",
  "supervisor",
  "institute_admin",
  "kmu_admin",
] as const
export type SignInRole = (typeof SIGN_IN_ROLES)[number]

export const SIGN_IN_LABEL: Record<SignInRole, string> = {
  student: "Student",
  supervisor: "Supervisor",
  institute_admin: "Institute admin",
  kmu_admin: "KMU admin",
}

/** The roles each sign-in tab lets in. Co-supervisors from outside KMU sign in as supervisors. */
const TAB_ROLES: Record<SignInRole, Array<Role>> = {
  student: ["student"],
  supervisor: ["supervisor", "external_cosupervisor"],
  institute_admin: ["institute_admin"],
  kmu_admin: ["kmu_admin"],
}

/** Admin roles first: a person with several roles lands on the highest one. */
const HOMES: Array<[Role, string]> = [
  ["kmu_admin", "/kmu"],
  ["institute_admin", "/admin"],
  ["supervisor", "/supervisor"],
  ["student", "/home"],
  ["external_cosupervisor", "/co-supervised"],
]

/** The tab to open when a page sent the person to sign in, judged by where they were going. */
export function tabForPath(path: string | undefined): SignInRole | undefined {
  const top = path?.split(/[/?#]/)[1]
  if (top === "kmu") return "kmu_admin"
  if (top === "admin") return "institute_admin"
  if (top === "supervisor" || top === "co-supervised") return "supervisor"
  return undefined
}

/** The role a person signs in as through this tab, or null when their account has none of its roles. */
export function signInRole(v: Viewer, tab: SignInRole): Role | null {
  return TAB_ROLES[tab].find((r) => hasRole(v, r)) ?? null
}

/** Where a person lands after signing in: the home of `role` when given, else their highest role's. */
export function homePathFor(v: Viewer, role?: Role): string {
  if (v.mustChangePassword) return "/first-sign-in"
  const home = HOMES.find(([r]) => (role ? r === role : hasRole(v, r)))
  return home?.[1] ?? "/library"
}
