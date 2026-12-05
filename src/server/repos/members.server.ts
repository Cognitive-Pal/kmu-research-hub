import { and, eq, inArray } from "drizzle-orm"
import { newId } from "@/domain/ids"
import { researchMembers } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type MemberRow = typeof researchMembers.$inferSelect
export type MemberStatus = MemberRow["status"]

/** Rows that hold a place in the team. */
export const LIVE_STATUSES: Array<MemberStatus> = [
  "invited",
  "awaiting_admins",
  "joined",
]

export async function insertMember(
  ex: Executor,
  m: Omit<typeof researchMembers.$inferInsert, "id" | "createdAt">
): Promise<string> {
  const id = newId("rmb")
  await ex.insert(researchMembers).values({ ...m, id, createdAt: new Date() })
  return id
}

/** The viewer's live row in a research (invited, awaiting admins or joined), if any. */
export async function liveMembership(
  ex: Executor,
  researchId: string,
  userId: string
): Promise<MemberRow | undefined> {
  const [m] = await ex
    .select()
    .from(researchMembers)
    .where(
      and(
        eq(researchMembers.researchId, researchId),
        eq(researchMembers.userId, userId),
        inArray(researchMembers.status, LIVE_STATUSES)
      )
    )
  return m
}

/** When the research leaves the active stages, its members are free to start or join another. */
export async function deactivateMembers(
  ex: Executor,
  researchId: string
): Promise<void> {
  await ex
    .update(researchMembers)
    .set({ active: false })
    .where(eq(researchMembers.researchId, researchId))
}
