import { and, eq, gt, isNull } from "drizzle-orm"
import { newId } from "@/domain/ids"
import { institutes, invitations, profiles } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type InvitationPurpose = (typeof invitations.$inferSelect)["purpose"]

export async function insertInvitation(
  ex: Executor,
  i: {
    tokenHash: string
    userId: string
    purpose: InvitationPurpose
    instituteId: string | null
    expiresAt: Date
    createdBy: string
  }
) {
  await ex
    .insert(invitations)
    .values({ id: newId("inv"), ...i, createdAt: new Date() })
}

const open = (now: Date) =>
  and(
    isNull(invitations.usedAt),
    isNull(invitations.revokedAt),
    gt(invitations.expiresAt, now)
  )

/** An unused, unrevoked, unexpired invitation with the person it is for. */
export async function openInvitationByHash(
  ex: Executor,
  tokenHash: string,
  now: Date
) {
  const [i] = await ex
    .select({
      id: invitations.id,
      userId: invitations.userId,
      purpose: invitations.purpose,
      instituteId: invitations.instituteId,
      name: profiles.fullName,
      email: profiles.email,
      instituteCode: institutes.code,
    })
    .from(invitations)
    .innerJoin(profiles, eq(profiles.id, invitations.userId))
    .leftJoin(institutes, eq(institutes.id, invitations.instituteId))
    .where(and(eq(invitations.tokenHash, tokenHash), open(now)))
  return i
}

/** Marks the invitation used. False when someone used it first. */
export async function claimInvitation(
  ex: Executor,
  id: string,
  now: Date
): Promise<boolean> {
  const rows = await ex
    .update(invitations)
    .set({ usedAt: now })
    .where(and(eq(invitations.id, id), open(now)))
    .returning({ id: invitations.id })
  return rows.length > 0
}

export async function revokeOpenInvitations(ex: Executor, userId: string) {
  await ex
    .update(invitations)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(invitations.userId, userId),
        isNull(invitations.usedAt),
        isNull(invitations.revokedAt)
      )
    )
}
