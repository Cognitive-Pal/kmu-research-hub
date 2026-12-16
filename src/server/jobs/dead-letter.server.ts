import { countAuditSince, lastAuditAt, writeAudit } from "../repos/audit.server"
import type { Db, Executor } from "../db/client.server"
import type { Ports } from "../ports.server"

const HOUR = 3_600_000

/** Records jobs that ran out of attempts or that the queue gave up on; the next cron run alerts ops. */
export async function recordDeadLetters(
  ex: Executor,
  jobIds: Array<string>
): Promise<void> {
  console.error(`[jobs] ${jobIds.length} job(s) gave up:`, jobIds)
  for (const id of jobIds)
    await writeAudit(ex, {
      actorId: null,
      action: "job.dead_lettered",
      subjectType: "job",
      subjectId: id,
    })
}

/**
 * Emails the ops address how many jobs gave up since the last alert, at most once an hour.
 * The alert is recorded only after the email is sent, so a failed send is tried again next run.
 */
export async function alertOpsAboutDeadJobs(
  db: Db,
  ports: Ports,
  opsEmail: string,
  now: Date
): Promise<void> {
  const lastAlert = await lastAuditAt(db, "ops.dead_letter_alert")
  if (lastAlert && now.getTime() - lastAlert.getTime() < HOUR) return
  const count = await countAuditSince(
    db,
    "job.dead_lettered",
    lastAlert ?? new Date(0)
  )
  if (!count) return

  const tasks = count === 1 ? "1 automatic task" : `${count} automatic tasks`
  await ports.mailer.send({
    to: opsEmail,
    subject: `Research Hub: ${tasks} failed`,
    text: `${tasks} kept failing and may need a manual retry. Open Failed automatic tasks in the KMU admin area to look.`,
  })
  await writeAudit(db, {
    actorId: null,
    action: "ops.dead_letter_alert",
    subjectType: "job",
    subjectId: "all",
    data: { count },
  })
}
