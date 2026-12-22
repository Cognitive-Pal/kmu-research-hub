import { and, eq, ne, sql } from "drizzle-orm"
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
  p: {
    id: string
    fullName: string
    email: string
    addedVia: AddedVia
    mobile?: string | null
    cnic?: string | null
    mustChangePassword?: boolean
    oneTimeExpiresAt?: Date | null
  }
) {
  const at = new Date()
  await ex
    .insert(profiles)
    .values({ ...p, createdAt: at, updatedAt: at })
    .onConflictDoNothing()
}

/** Mobile and CNIC, as digits only. */
export async function setProfileIdentity(
  ex: Executor,
  userId: string,
  identity: { mobile: string; cnic: string }
) {
  await ex
    .update(profiles)
    .set({ ...identity, updatedAt: new Date() })
    .where(eq(profiles.id, userId))
}

export async function setProfileNameEmail(
  ex: Executor,
  userId: string,
  p: { fullName: string; email: string }
) {
  await ex
    .update(profiles)
    .set({ ...p, updatedAt: new Date() })
    .where(eq(profiles.id, userId))
}

/** Whether another account, student or faculty, already holds this CNIC or B-Form number. */
export async function cnicTaken(
  ex: Executor,
  cnic: string,
  userId: string
): Promise<boolean> {
  const [r] = await ex
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.cnic, cnic), ne(profiles.id, userId)))
    .limit(1)
  return Boolean(r)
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

export async function profileIdByEmail(
  ex: Executor,
  email: string
): Promise<string | undefined> {
  const [p] = await ex
    .select({ id: profiles.id })
    .from(profiles)
    .where(sql`lower(${profiles.email}) = ${email.toLowerCase()}`)
  return p?.id
}

/** A new slip: the one-time password is in use until it expires or is replaced. */
export async function setOneTimePassword(
  ex: Executor,
  userId: string,
  expiresAt: Date
) {
  await ex
    .update(profiles)
    .set({
      mustChangePassword: true,
      oneTimeExpiresAt: expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, userId))
}

export async function clearOneTimePassword(ex: Executor, userId: string) {
  await ex
    .update(profiles)
    .set({
      mustChangePassword: false,
      oneTimeExpiresAt: null,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, userId))
}

/** The person chose their own password: first sign-in done (kept if already set). */
export async function markPasswordChosen(ex: Executor, userId: string) {
  const at = new Date()
  await ex
    .update(profiles)
    .set({
      mustChangePassword: false,
      oneTimeExpiresAt: null,
      firstSignInAt: sql`coalesce(${profiles.firstSignInAt}, ${at})`,
      lastSignInAt: at,
      updatedAt: at,
    })
    .where(eq(profiles.id, userId))
}

export async function touchLastSignIn(ex: Executor, userId: string) {
  await ex
    .update(profiles)
    .set({ lastSignInAt: new Date() })
    .where(eq(profiles.id, userId))
}

export async function setMembershipStatus(
  ex: Executor,
  m: { userId: string; role: Role; instituteId: string },
  status: "active" | "deactivated"
) {
  await ex
    .update(memberships)
    .set({ status })
    .where(
      and(
        eq(memberships.userId, m.userId),
        eq(memberships.role, m.role),
        eq(memberships.instituteId, m.instituteId)
      )
    )
}

/** Whether the person still holds another active membership besides the given role. */
export async function hasOtherActiveMembership(
  ex: Executor,
  userId: string,
  role: Role
): Promise<boolean> {
  const [m] = await ex
    .select({ id: memberships.id })
    .from(memberships)
    .where(
      and(
        eq(memberships.userId, userId),
        eq(memberships.status, "active"),
        ne(memberships.role, role)
      )
    )
    .limit(1)
  return Boolean(m)
}

export async function hasActiveRole(
  ex: Executor,
  role: Role
): Promise<boolean> {
  const [m] = await ex
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.role, role), eq(memberships.status, "active")))
    .limit(1)
  return Boolean(m)
}

/** Emails of everyone holding this role, for notices such as "an institute is live". */
export async function activeRoleEmails(
  ex: Executor,
  role: Role
): Promise<Array<string>> {
  const rows = await ex
    .selectDistinct({ email: profiles.email })
    .from(memberships)
    .innerJoin(profiles, eq(profiles.id, memberships.userId))
    .where(and(eq(memberships.role, role), eq(memberships.status, "active")))
  return rows.map((r) => r.email)
}

/** The active admins of one institute; `joined` once they have signed in. */
export function instituteAdmins(ex: Executor, instituteId: string) {
  return ex
    .select({
      userId: profiles.id,
      name: profiles.fullName,
      email: profiles.email,
      joined: sql<boolean>`${profiles.firstSignInAt} is not null`,
    })
    .from(memberships)
    .innerJoin(profiles, eq(profiles.id, memberships.userId))
    .where(
      and(
        eq(memberships.role, "institute_admin"),
        eq(memberships.instituteId, instituteId),
        eq(memberships.status, "active")
      )
    )
    .orderBy(profiles.fullName)
}

/** Emails of the active admins of one institute. */
export async function instituteAdminEmails(
  ex: Executor,
  instituteId: string
): Promise<Array<string>> {
  const rows = await ex
    .select({ email: profiles.email })
    .from(memberships)
    .innerJoin(profiles, eq(profiles.id, memberships.userId))
    .where(
      and(
        eq(memberships.role, "institute_admin"),
        eq(memberships.instituteId, instituteId),
        eq(memberships.status, "active")
      )
    )
  return rows.map((r) => r.email)
}
