import { and, eq } from "drizzle-orm"
import { newId } from "@/domain/ids"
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

export async function getProfile(ex: Executor, userId: string) {
  const [p] = await ex.select().from(profiles).where(eq(profiles.id, userId))
  return p
}

/** Inserts the profile; does nothing if it exists (safe to retry after a half-finished sign-up). */
export async function insertProfile(
  ex: Executor,
  p: { id: string; fullName: string; email: string; addedVia: AddedVia }
) {
  const at = new Date()
  await ex
    .insert(profiles)
    .values({ ...p, createdAt: at, updatedAt: at })
    .onConflictDoNothing()
}

export async function setProfileMobile(
  ex: Executor,
  userId: string,
  mobile: string
) {
  await ex
    .update(profiles)
    .set({ mobile, updatedAt: new Date() })
    .where(eq(profiles.id, userId))
}

/** Adds an active membership; does nothing if the same one exists. */
export async function addMembership(
  ex: Executor,
  m: { userId: string; role: Role; instituteId: string | null }
) {
  await ex
    .insert(memberships)
    .values({ id: newId("mem"), ...m, status: "active", createdAt: new Date() })
    .onConflictDoNothing()
}

export async function setMembershipInstitute(
  ex: Executor,
  userId: string,
  role: Role,
  instituteId: string | null
) {
  await ex
    .update(memberships)
    .set({ instituteId })
    .where(and(eq(memberships.userId, userId), eq(memberships.role, role)))
}
