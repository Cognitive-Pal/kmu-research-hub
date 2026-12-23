import { hasRole, instituteIdsFor, requireRole } from "@/domain/authz"
import { AppError } from "@/lib/app-error"
import { requeueJob } from "../jobs/jobs.server"
import { listAudit, writeAudit } from "../repos/audit.server"
import { instituteNamesAndCodes } from "../repos/institutes.server"
import { listFailedJobs, resetAttempts } from "../repos/jobs.server"
import type { Viewer } from "@/domain/authz"
import type { Deps } from "../deps.server"

const PAGE = 50
/** A job that has failed this often needs a person to look at it. */
const FAILED_AFTER = 3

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

export async function failedJobs(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "kmu_admin")
  return listFailedJobs(deps.db, FAILED_AFTER)
}

/** Gives a failed job a fresh set of attempts and sends it to the queue again. */
export async function retryJob(deps: Deps, viewer: Viewer, jobId: string) {
  requireRole(viewer, "kmu_admin")
  await deps.db.transaction(async (tx) => {
    if (!(await resetAttempts(tx, jobId)))
      throw new AppError(
        "NOT_FOUND",
        "This task is already done or no longer exists."
      )
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "job.retried",
      subjectType: "job",
      subjectId: jobId,
    })
  })
  requeueJob(jobId)
}

/** Every institute by code, for the KMU audit log's institute filter. */
export async function auditInstitutes(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "kmu_admin")
  return instituteNamesAndCodes(deps.db)
}
