import { hasRole } from "@/domain/authz"
import { liveMembership } from "../repos/members.server"
import { getResearch } from "../repos/research.server"
import type { Executor } from "../db/client.server"
import type { Viewer } from "@/domain/authz"

export type AccessRole =
  | "lead"
  | "co_author"
  | "supervisor"
  | "co_supervisor"
  | "institute_admin"
  | "kmu_admin"

export type Access = {
  canRead: boolean
  canEdit: boolean
  canComment: boolean
  canDecide: boolean
  role: AccessRole | null
}

const grant = (
  role: AccessRole | null,
  rights: Array<"read" | "edit" | "comment" | "decide">
): Access => ({
  role,
  canRead: rights.includes("read"),
  canEdit: rights.includes("edit"),
  canComment: rights.includes("comment"),
  canDecide: rights.includes("decide"),
})

const NONE = grant(null, [])

/**
 * What the viewer may do with a research. Every read and write of a research goes through this.
 * Stage rules (what can change when) stay in the services.
 */
export async function researchAccess(
  ex: Executor,
  researchId: string,
  viewer: Viewer
): Promise<Access> {
  const r = await getResearch(ex, researchId)
  if (!r) return NONE
  if (r.supervisorId === viewer.userId)
    return grant("supervisor", ["read", "comment", "decide"])
  if (r.coSupervisorId === viewer.userId)
    return grant("co_supervisor", ["read", "comment"])

  const m = await liveMembership(ex, researchId, viewer.userId)
  if (m?.status === "joined")
    return m.role === "lead"
      ? grant("lead", ["read", "edit", "comment"])
      : grant("co_author", ["read", "comment"])

  if (hasRole(viewer, "institute_admin", r.instituteId))
    return grant("institute_admin", ["read"])
  if (hasRole(viewer, "kmu_admin")) return grant("kmu_admin", ["read"])
  return NONE
}
