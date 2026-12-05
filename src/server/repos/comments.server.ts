import { asc, eq, lt, sql } from "drizzle-orm"
import { newId } from "@/domain/ids"
import {
  commentNotifications,
  profiles,
  researchComments,
} from "../db/schema.server"
import type { Executor } from "../db/client.server"

export async function insertComment(
  ex: Executor,
  c: { researchId: string; authorId: string; body: string }
): Promise<string> {
  const id = newId("cmt")
  await ex.insert(researchComments).values({ ...c, id, createdAt: new Date() })
  return id
}

export function commentsOf(ex: Executor, researchId: string) {
  return ex
    .select({
      id: researchComments.id,
      body: researchComments.body,
      at: researchComments.createdAt,
      authorId: researchComments.authorId,
      authorName: profiles.fullName,
    })
    .from(researchComments)
    .innerJoin(profiles, eq(profiles.id, researchComments.authorId))
    .where(eq(researchComments.researchId, researchId))
    .orderBy(asc(researchComments.createdAt))
}

/**
 * Records `now` as the last comment email for each user not emailed since `notifiedBefore`,
 * and returns those users: the ones to email now.
 */
export async function claimCommentNotifications(
  ex: Executor,
  researchId: string,
  userIds: Array<string>,
  now: Date,
  notifiedBefore: Date
): Promise<Array<string>> {
  if (!userIds.length) return []
  const rows = await ex
    .insert(commentNotifications)
    .values(
      userIds.map((userId) => ({ researchId, userId, lastNotifiedAt: now }))
    )
    .onConflictDoUpdate({
      target: [commentNotifications.researchId, commentNotifications.userId],
      set: { lastNotifiedAt: sql`excluded.last_notified_at` },
      setWhere: lt(commentNotifications.lastNotifiedAt, notifiedBefore),
    })
    .returning({ userId: commentNotifications.userId })
  return rows.map((r) => r.userId)
}
