import { and, asc, eq, ilike, isNull, or, sql } from "drizzle-orm"
import {
  auditLog,
  invitations,
  profiles,
  supervisionRequests,
  supervisors,
} from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type SupervisorRow = typeof supervisors.$inferSelect

export async function insertSupervisor(
  ex: Executor,
  s: {
    userId: string
    instituteId: string
    designation: string
    expertise?: Array<string>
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
      | "expertise"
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

/** Raw subqueries skip Drizzle's column mapping; nulls never reach a decoder. */
const toDate = (v: string | Date): Date | null => new Date(v)

const SLIP_ACTIONS = ["supervisor.added_slip", "supervisor.slip_renewed"]

/** Supervisors of one institute with what the admin list needs to work out each account's state. */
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
      email: profiles.email,
      designation: supervisors.designation,
      addedVia: profiles.addedVia,
      mustChangePassword: profiles.mustChangePassword,
      firstSignInAt: profiles.firstSignInAt,
      lastSignInAt: profiles.lastSignInAt,
      deactivatedAt: supervisors.deactivatedAt,
      invitationExpiresAt: sql<Date | null>`(
        select max(${invitations.expiresAt}) from ${invitations}
        where ${invitations.userId} = ${supervisors.userId}
          and ${isNull(invitations.usedAt)} and ${isNull(invitations.revokedAt)}
      )`.mapWith(toDate),
      // Slips are never stored; the audit log records when each was made.
      slipMadeAt: sql<Date | null>`(
        select max(${auditLog.createdAt}) from ${auditLog}
        where ${auditLog.subjectType} = 'profile' and ${auditLog.subjectId} = ${supervisors.userId}
          and ${auditLog.action} in (${sql.join(
            SLIP_ACTIONS.map((a) => sql`${a}`),
            sql`, `
          )})
      )`.mapWith(toDate),
      waitingRequests: sql<number>`(
        select count(*)::int from ${supervisionRequests}
        where ${supervisionRequests.supervisorId} = ${supervisors.userId}
          and ${supervisionRequests.status} = 'pending'
      )`,
      oldestWaitingAt: sql<Date | null>`(
        select min(${supervisionRequests.createdAt}) from ${supervisionRequests}
        where ${supervisionRequests.supervisorId} = ${supervisors.userId}
          and ${supervisionRequests.status} = 'pending'
      )`.mapWith(toDate),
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
    .orderBy(asc(profiles.fullName))
}
