import { and, asc, eq, ilike, or, sql } from "drizzle-orm"
import { profiles, supervisionRequests, supervisors } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type SupervisorRow = typeof supervisors.$inferSelect

export async function insertSupervisor(
  ex: Executor,
  s: {
    userId: string
    instituteId: string
    designation: string
  }
) {
  const at = new Date()
  await ex.insert(supervisors).values({ ...s, createdAt: at, updatedAt: at })
}

export async function getSupervisor(
  ex: Executor,
  userId: string
): Promise<SupervisorRow | undefined> {
  const [s] = await ex
    .select()
    .from(supervisors)
    .where(eq(supervisors.userId, userId))
  return s
}

export async function updateSupervisor(
  ex: Executor,
  userId: string,
  patch: Partial<
    Pick<
      SupervisorRow,
      | "designation"
      | "placesPerSession"
      | "bio"
      | "profileCompletedAt"
      | "deactivatedAt"
    >
  >
) {
  await ex
    .update(supervisors)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(supervisors.userId, userId))
}

export async function markSeenByAdmin(ex: Executor, userId: string) {
  const at = new Date()
  await ex
    .update(supervisors)
    .set({ adminSeenAt: at, updatedAt: at })
    .where(eq(supervisors.userId, userId))
}

/** Supervisors of one institute for the admin's faculty list: ones not yet checked first, then A to Z. */
export function listSupervisors(
  ex: Executor,
  instituteId: string,
  search?: string
) {
  const term = search?.trim()
  const like = term ? `%${term.replace(/[\\%_]/g, "\\$&")}%` : undefined
  return ex
    .select({
      userId: supervisors.userId,
      name: profiles.fullName,
      designation: supervisors.designation,
      cnic: profiles.cnic,
      mobile: profiles.mobile,
      createdAt: supervisors.createdAt,
      adminSeenAt: supervisors.adminSeenAt,
      deactivatedAt: supervisors.deactivatedAt,
      lastSignInAt: profiles.lastSignInAt,
      waitingRequests: sql<number>`(
        select count(*)::int from ${supervisionRequests}
        where ${supervisionRequests.supervisorId} = ${supervisors.userId}
          and ${supervisionRequests.status} = 'pending'
      )`,
    })
    .from(supervisors)
    .innerJoin(profiles, eq(profiles.id, supervisors.userId))
    .where(
      and(
        eq(supervisors.instituteId, instituteId),
        like
          ? or(ilike(profiles.fullName, like), ilike(profiles.email, like))
          : undefined
      )
    )
    .orderBy(
      sql`${supervisors.adminSeenAt} is not null`,
      asc(profiles.fullName)
    )
}
