import { hasRole } from "./authz"
import type { Viewer } from "./authz"

/** Where a person lands after signing in. Admin roles win over the rest. */
export function homePathFor(v: Viewer): string {
  if (v.mustChangePassword) return "/first-sign-in"
  if (hasRole(v, "kmu_admin")) return "/kmu"
  if (hasRole(v, "institute_admin")) return "/admin"
  if (hasRole(v, "supervisor")) return "/supervisor"
  if (hasRole(v, "student")) return "/home"
  if (hasRole(v, "external_cosupervisor")) return "/co-supervised"
  return "/library"
}
