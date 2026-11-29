import { eq } from "drizzle-orm"
import { memberships, profiles } from "../db/schema.server"
import type { Executor } from "../db/client.server"
import type { Role } from "@/domain/authz"

export type AddedVia = (typeof profiles.$inferSelect)["addedVia"]

export async function upsertProfile(
  ex: Executor,
  p: {
    id: string
    fullName: string
    email: string
    mobile?: string | null
    addedVia: AddedVia
  }
) {
  const at = new Date()
  await ex
    .insert(profiles)
    .values({ ...p, mobile: p.mobile ?? null, createdAt: at, updatedAt: at })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        fullName: p.fullName,
        email: p.email,
        mobile: p.mobile ?? null,
        updatedAt: at,
      },
    })
}

export async function getMemberships(
  ex: Executor,
  userId: string
): Promise<
  Array<{
    role: Role
    instituteId: string | null
    status: "active" | "deactivated"
  }>
> {
  return ex
    .select({
      role: memberships.role,
      instituteId: memberships.instituteId,
      status: memberships.status,
    })
    .from(memberships)
    .where(eq(memberships.userId, userId))
}

export async function getMustChangePassword(
  ex: Executor,
  userId: string
): Promise<{ mustChange: boolean; expired: boolean }> {
  const [p] = await ex
    .select({
      mustChange: profiles.mustChangePassword,
      expiresAt: profiles.oneTimeExpiresAt,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
  if (!p?.mustChange) return { mustChange: false, expired: false }
  return {
    mustChange: true,
    expired: !p.expiresAt || p.expiresAt.getTime() < Date.now(),
  }
}
