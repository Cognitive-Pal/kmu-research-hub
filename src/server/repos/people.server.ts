import { eq } from "drizzle-orm"
import { memberships, profiles } from "../db/schema.server"
import type { Executor } from "../db/client.server"
import type { Role } from "@/domain/authz"

export async function upsertProfile(
  ex: Executor,
  p: { id: string; fullName: string; email: string; mobile?: string | null }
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

/** Plan 02 replaces this with a query on profiles.must_change_password. */
export function getMustChangePassword(
  _ex: Executor,
  _userId: string
): Promise<boolean> {
  return Promise.resolve(false)
}
