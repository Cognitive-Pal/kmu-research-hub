import { workerScope } from "../scope.server"
import {
  MAX_ATTEMPTS,
  claimJob,
  claimPending,
  insertJob,
  markDone,
  markFailed,
} from "../repos/jobs.server"
import { recordDeadLetters } from "./dead-letter.server"
import type { Db, Executor, Tx } from "../db/client.server"
import type { Ports } from "../ports.server"
import type { JobRow } from "../repos/jobs.server"

export type JobKind =
  "email" | "embed_research" | "archive_embed_batch" | "expire_invitations"
export type JobHandler = (
  payload: Record<string, unknown>,
  ctx: { db: Executor; ports: Ports }
) => Promise<void> | void

const handlers = new Map<JobKind, JobHandler>()
export function registerJobHandler(kind: JobKind, fn: JobHandler): void {
  handlers.set(kind, fn)
}

registerJobHandler("email", async (p, { ports }) => {
  await ports.mailer.send({
    to: String(p.to),
    subject: String(p.subject),
    text: String(p.text),
    ...(p.html ? { html: String(p.html) } : {}),
  })
})

/** Call inside the transaction that makes the change. On Workers the id goes to the queue when the invocation ends. */
export async function enqueueJob(
  ex: Executor,
  kind: JobKind,
  payload: Record<string, unknown>
): Promise<string> {
  const id = await insertJob(ex, kind, payload)
  workerScope.getStore()?.jobIds.add(id)
  return id
}

/** Sends an existing job to the queue again when the invocation ends (e.g. after a retry). */
export function requeueJob(id: string): void {
  workerScope.getStore()?.jobIds.add(id)
}

/** Queue consumer path: runs one job unless it is already done or running elsewhere. */
export async function runJob(db: Db, ports: Ports, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const job = await claimJob(tx, id)
    if (job) await execute(tx, ports, job)
  })
}

/** Cron safety net and the Bun path: runs whatever is still pending. Returns how many jobs ran. */
export async function drainPendingJobs(
  db: Db,
  ports: Ports,
  opts: { olderThanMs: number; limit: number }
): Promise<number> {
  return db.transaction(async (tx) => {
    const before = new Date(Date.now() - opts.olderThanMs + 1)
    const claimed = await claimPending(tx, before, opts.limit)
    for (const job of claimed) await execute(tx, ports, job)
    return claimed.length
  })
}

/**
 * The handler runs in a savepoint: its writes commit together with `doneAt`, and a failure
 * rolls them back while the attempt is still recorded. Handlers must be idempotent (queue retries).
 */
async function execute(tx: Tx, ports: Ports, job: JobRow): Promise<void> {
  try {
    await tx.transaction(async (sp) => {
      const handler = handlers.get(job.kind as JobKind)
      if (!handler) throw new Error(`no handler for ${job.kind}`)
      await handler(job.payload, { db: sp, ports })
      await markDone(sp, job.id)
    })
  } catch (error) {
    const attempts = await markFailed(tx, job.id, describe(error))
    if (attempts === MAX_ATTEMPTS) await recordDeadLetters(tx, [job.id])
  }
}

/** Puts the root cause first: Drizzle wraps database errors in "Failed query: ...". */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  return error.cause instanceof Error
    ? `${error.cause.message} (${error.message})`
    : error.message
}
