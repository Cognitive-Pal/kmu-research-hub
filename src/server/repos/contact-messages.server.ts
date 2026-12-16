import { and, count, eq, gte, lt, sql } from "drizzle-orm"
import { contactMessages } from "../db/schema.server"
import type { Executor } from "../db/client.server"

/** Lets one sender in at a time until the transaction ends, so a limit counted inside it holds. Reads go on. */
export async function lockContactMessages(tx: Executor) {
  await tx.execute(
    sql`lock table ${contactMessages} in share row exclusive mode`
  )
}

export async function logContactMessage(
  ex: Executor,
  row: typeof contactMessages.$inferInsert
) {
  await ex.insert(contactMessages).values(row)
}

export async function countFromIpSince(
  ex: Executor,
  ipHash: string,
  since: Date
): Promise<number> {
  const [r] = await ex
    .select({ n: count() })
    .from(contactMessages)
    .where(
      and(
        eq(contactMessages.ipHash, ipHash),
        gte(contactMessages.createdAt, since)
      )
    )
  return r?.n ?? 0
}

export async function countToRecipientSince(
  ex: Executor,
  recipientId: string,
  since: Date
): Promise<number> {
  const [r] = await ex
    .select({ n: count() })
    .from(contactMessages)
    .where(
      and(
        eq(contactMessages.recipientId, recipientId),
        gte(contactMessages.createdAt, since)
      )
    )
  return r?.n ?? 0
}

export async function purgeContactMessages(ex: Executor, before: Date) {
  await ex.delete(contactMessages).where(lt(contactMessages.createdAt, before))
}
