import { countAuditSince, lastAuditAt, writeAudit } from "../repos/audit.server"
import type { Db } from "../db/client.server"
import type { Ports } from "../ports.server"

const HOUR = 3_600_000

/**
 * Messages the queue gave up on. Each one is recorded in the audit log; the ops address gets at
 * most one email an hour, with how many arrived since the last email.
 */
export async function handleDeadLetters(
  db: Db,
  ports: Ports,
  jobIds: Array<string>,
  opsEmail: string
): Promise<void> {
  console.error(`[queue] ${jobIds.length} job(s) dead-lettered:`, jobIds)
  const lastAlert = await db.transaction(async (tx) => {
    for (const id of jobIds)
      await writeAudit(tx, {
        actorId: null,
        action: "job.dead_lettered",
        subjectType: "job",
        subjectId: id,
      })
    return lastAuditAt(tx, "ops.dead_letter_alert")
  })
  if (lastAlert && Date.now() - lastAlert.getTime() < HOUR) return

  const count = await countAuditSince(
    db,
    "job.dead_lettered",
    lastAlert ?? new Date(0)
  )
  await ports.mailer.send({
    to: opsEmail,
    subject: `Research Hub: ${count} background job(s) gave up`,
    text: `${count} background job(s) failed every retry and went to the dead-letter queue. Open Failed jobs in the KMU admin area to look at them and retry.`,
  })
  await writeAudit(db, {
    actorId: null,
    action: "ops.dead_letter_alert",
    subjectType: "job",
    subjectId: jobIds[0] ?? "none",
    data: { count },
  })
}
