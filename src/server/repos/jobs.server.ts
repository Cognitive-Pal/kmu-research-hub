import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm"
import { newId } from "@/domain/ids"
import { jobsOutbox } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type JobRow = typeof jobsOutbox.$inferSelect

/** A job past this many failed attempts stays in the table for a person to look at. */
export const MAX_ATTEMPTS = 8

export async function insertJob(
  ex: Executor,
  kind: string,
  payload: Record<string, unknown>
): Promise<string> {
  const id = newId("job")
  await ex
    .insert(jobsOutbox)
    .values({ id, kind, payload, createdAt: new Date() })
  return id
}

/** Locks one pending job, or returns nothing when it is done or another invocation holds it. */
export async function claimJob(
  ex: Executor,
  id: string
): Promise<JobRow | undefined> {
  const [job] = await ex
    .select()
    .from(jobsOutbox)
    .where(and(eq(jobsOutbox.id, id), isNull(jobsOutbox.doneAt)))
    .for("update", { skipLocked: true })
  return job
}

/** Locks up to `limit` pending jobs created before `before`, skipping ones another invocation holds. */
export function claimPending(
  ex: Executor,
  before: Date,
  limit: number
): Promise<Array<JobRow>> {
  return ex
    .select()
    .from(jobsOutbox)
    .where(
      and(
        isNull(jobsOutbox.doneAt),
        lt(jobsOutbox.createdAt, before),
        lt(jobsOutbox.attempts, MAX_ATTEMPTS)
      )
    )
    .orderBy(asc(jobsOutbox.createdAt))
    .limit(limit)
    .for("update", { skipLocked: true })
}

/** A done job keeps no payload: emails carry invitation links and personal details. */
export async function markDone(ex: Executor, id: string): Promise<void> {
  await ex
    .update(jobsOutbox)
    .set({ doneAt: new Date(), lastError: null, payload: {} })
    .where(eq(jobsOutbox.id, id))
}

/** Records a failed attempt and returns how many there have been. */
export async function markFailed(
  ex: Executor,
  id: string,
  message: string
): Promise<number> {
  const [row] = await ex
    .update(jobsOutbox)
    .set({
      attempts: sql`${jobsOutbox.attempts} + 1`,
      lastError: message.slice(0, 500),
    })
    .where(eq(jobsOutbox.id, id))
    .returning({ attempts: jobsOutbox.attempts })
  return row?.attempts ?? 0
}

export async function markSent(
  ex: Executor,
  ids: Array<string>
): Promise<void> {
  if (!ids.length) return
  await ex
    .update(jobsOutbox)
    .set({ sentAt: new Date() })
    .where(inArray(jobsOutbox.id, ids))
}

/** Jobs still not done after `minAttempts` tries, newest first. */
export function listFailedJobs(ex: Executor, minAttempts: number) {
  return ex
    .select({
      id: jobsOutbox.id,
      kind: jobsOutbox.kind,
      attempts: jobsOutbox.attempts,
      lastError: jobsOutbox.lastError,
      createdAt: jobsOutbox.createdAt,
    })
    .from(jobsOutbox)
    .where(
      and(isNull(jobsOutbox.doneAt), gte(jobsOutbox.attempts, minAttempts))
    )
    .orderBy(desc(jobsOutbox.createdAt))
    .limit(200)
}

/** Gives a pending job a fresh set of attempts. False when it is unknown or already done. */
export async function resetAttempts(
  ex: Executor,
  id: string
): Promise<boolean> {
  const rows = await ex
    .update(jobsOutbox)
    .set({ attempts: 0 })
    .where(and(eq(jobsOutbox.id, id), isNull(jobsOutbox.doneAt)))
    .returning({ id: jobsOutbox.id })
  return rows.length > 0
}
