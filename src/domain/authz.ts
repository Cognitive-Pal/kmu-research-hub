import { AppError } from "@/lib/app-error"

export type Role =
  | "kmu_admin"
  | "institute_admin"
  | "supervisor"
  | "student"
  | "external_cosupervisor"
export type Membership = { role: Role; instituteId: string | null }
export type Viewer = {
  userId: string
  name: string
  email: string
  memberships: Array<Membership>
  mustChangePassword: boolean
  /** The one-time password from a sign-in slip has expired. */
  slipExpired: boolean
}

export function hasRole(v: Viewer, role: Role, instituteId?: string): boolean {
  return v.memberships.some(
    (m) =>
      m.role === role &&
      (instituteId === undefined || m.instituteId === instituteId)
  )
}

/** kmu_admin is university-wide, so the institute is only checked for the other roles. */
export function requireRole(
  v: Viewer,
  roles: Role | Array<Role>,
  instituteId?: string
): void {
  const list = Array.isArray(roles) ? roles : [roles]
  if (
    !list.some((r) =>
      hasRole(v, r, r === "kmu_admin" ? undefined : instituteId)
    )
  )
    throw new AppError("FORBIDDEN", "You do not have access to this.")
}

export const instituteIdsFor = (v: Viewer, role: Role) =>
  v.memberships
    .filter((m) => m.role === role && m.instituteId)
    .map((m) => m.instituteId as string)
