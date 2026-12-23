import { hasRole, instituteIdsFor, requireRole } from "@/domain/authz"
import { AppError } from "@/lib/app-error"
import { listAudit } from "../repos/audit.server"
import { instituteNamesAndCodes } from "../repos/institutes.server"
import type { Viewer } from "@/domain/authz"
import type { Deps } from "../deps.server"

const PAGE = 50

export type AuditQuery = {
  instituteId?: string
  action?: string
  actorId?: string
  cursor?: string
}

const encodeCursor = (r: { createdAt: Date; id: string }) =>
  `${r.createdAt.toISOString()}~${r.id}`

function decodeCursor(cursor: string) {
  const [at, id] = cursor.split("~")
  const createdAt = new Date(at ?? "")
  if (!id || Number.isNaN(createdAt.getTime()))
    throw new AppError("VALIDATION", "This page link is not valid.")
  return { createdAt, id }
}

/** KMU admins see every row; an institute admin sees only their institute's. */
function auditScope(viewer: Viewer, asked: string | undefined) {
  requireRole(viewer, ["kmu_admin", "institute_admin"])
  if (hasRole(viewer, "kmu_admin")) return asked
  const own = instituteIdsFor(viewer, "institute_admin")
  if (asked && !own.includes(asked))
    throw new AppError("FORBIDDEN", "You do not have access to this.")
  return asked ?? own[0]
}

export async function auditLog(deps: Deps, viewer: Viewer, q: AuditQuery) {
  const rows = await listAudit(
    deps.db,
    {
      instituteId: auditScope(viewer, q.instituteId),
      action: q.action,
      actorId: q.actorId,
      after: q.cursor ? decodeCursor(q.cursor) : undefined,
    },
    PAGE + 1
  )
  const page = rows.slice(0, PAGE)
  const last = page.at(-1)
  return {
    rows: page,
    nextCursor: rows.length > PAGE && last ? encodeCursor(last) : null,
  }
}

/** Every institute by code, for the KMU audit log's institute filter. */
export async function auditInstitutes(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "kmu_admin")
  return instituteNamesAndCodes(deps.db)
}
