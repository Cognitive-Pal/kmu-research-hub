import { daysBetween } from "@/domain/dates"
import { EMBEDDING_MODEL } from "../ai/workers-ai.server"
import { appEnv } from "../env.server"
import { requestReminder } from "../mail/templates.server"
import { instituteAdminEmails } from "../repos/people.server"
import { getResearch, setEmbedding } from "../repos/research.server"
import { getRules } from "../repos/rules.server"
import { embeddingText } from "../repos/similarity.server"
import { lockStaleRequests, markReminded } from "../repos/supervision.server"
import { enqueueJob, registerJobHandler } from "./jobs.server"
import type { Db } from "../db/client.server"

/** Stores the research's embedding so later checks find it through the meaning layer. */
registerJobHandler("embed_research", async (p, { db, ports }) => {
  const r = await getResearch(db, String(p.researchId))
  if (!r) return
  const [embedding] = await ports.embedder.embed([
    embeddingText(r.title, r.keywords),
  ])
  if (!embedding) throw new Error("the embedder returned nothing")
  await setEmbedding(db, r.id, embedding, EMBEDDING_MODEL)
})

const DAY_MS = 86_400_000
/** A request is reminded at most once in this many days. */
const REMIND_EVERY_DAYS = 7

/**
 * Emails each institute's admins one list of the requests that have waited longer than
 * `requestReminderDays`, and records the reminder so each request is reminded once a week.
 */
export async function remindStaleRequests(db: Db, now: Date): Promise<void> {
  const rules = await getRules(db)
  const origin = appEnv().APP_ORIGIN
  await db.transaction(async (tx) => {
    const stale = await lockStaleRequests(
      tx,
      new Date(now.getTime() - rules.requestReminderDays * DAY_MS),
      new Date(now.getTime() - REMIND_EVERY_DAYS * DAY_MS)
    )
    const byInstitute = new Map<string, typeof stale>()
    for (const r of stale)
      byInstitute.set(r.instituteId, [
        ...(byInstitute.get(r.instituteId) ?? []),
        r,
      ])
    for (const [instituteId, requests] of byInstitute) {
      const mail = requestReminder({
        instituteCode: requests[0]!.instituteCode,
        days: rules.requestReminderDays,
        requests: requests.map((r) => ({
          studentName: r.studentName,
          supervisorName: r.supervisorName,
          days: daysBetween(r.createdAt, now),
        })),
        link: `${origin}/admin`,
      })
      for (const to of await instituteAdminEmails(tx, instituteId))
        await enqueueJob(tx, "email", { to, ...mail })
    }
    await markReminded(
      tx,
      stale.map((r) => r.id),
      now
    )
  })
}
