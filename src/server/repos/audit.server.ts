import { and, count, desc, eq, gt, max, sql } from "drizzle-orm"
import { newId } from "@/domain/ids"
import { auditLog, institutes, profiles } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export async function writeAudit(
  ex: Executor,
  e: {
    actorId: string | null
    action: string
    subjectType: string
    subjectId: string
    instituteId?: string | null
    data?: Record<string, unknown>
  }
): Promise<void> {
  await ex.insert(auditLog).values({
    id: newId("aud"),
    ...e,
    instituteId: e.instituteId ?? null,
    data: e.data ?? null,
    createdAt: new Date(),
  })
}

export type AuditFilter = {
  /** Undefined means every institute, null means KMU-level rows only. */
  instituteId?: string
  action?: string
  actorId?: string
  /** The last row of the previous page. */
  after?: { createdAt: Date; id: string }
}

/** Newest first, keyset-paged on (created_at, id) so new rows never shift later pages. */
export function listAudit(ex: Executor, f: AuditFilter, limit: number) {
  return ex
    .select({
      id: auditLog.id,
      action: auditLog.action,
      subjectType: auditLog.subjectType,
      subjectId: auditLog.subjectId,
      createdAt: auditLog.createdAt,
      actorId: auditLog.actorId,
      actorName: profiles.fullName,
      instituteCode: institutes.code,
    })
    .from(auditLog)
    .leftJoin(profiles, eq(profiles.id, auditLog.actorId))
    .leftJoin(institutes, eq(institutes.id, auditLog.instituteId))
    .where(
      and(
        f.instituteId === undefined
          ? undefined
          : eq(auditLog.instituteId, f.instituteId),
        f.action ? eq(auditLog.action, f.action) : undefined,
        f.actorId ? eq(auditLog.actorId, f.actorId) : undefined,
        f.after
          ? sql`(${auditLog.createdAt}, ${auditLog.id}) < (${f.after.createdAt}, ${f.after.id})`
          : undefined
      )
    )
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(limit)
}

export async function lastAuditAt(
  ex: Executor,
  action: string
): Promise<Date | null> {
  const [r] = await ex
    .select({ at: max(auditLog.createdAt) })
    .from(auditLog)
    .where(eq(auditLog.action, action))
  return r?.at ?? null
}

export async function countAuditSince(
  ex: Executor,
  action: string,
  since: Date
): Promise<number> {
  const [r] = await ex
    .select({ n: count() })
    .from(auditLog)
    .where(and(eq(auditLog.action, action), gt(auditLog.createdAt, since)))
  return r?.n ?? 0
}
