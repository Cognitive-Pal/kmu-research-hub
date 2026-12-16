import { and, asc, desc, eq, ilike, isNull, ne, or, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { newId } from "@/domain/ids"
import {
  cosupervisorRequests,
  institutes,
  personTags,
  profiles,
  research,
  supervisors,
  tags,
} from "../db/schema.server"
import { acceptedThisYearSql } from "./research.server"
import { tagNamesSql } from "./tags.server"
import type { Executor } from "../db/client.server"

export type CosupervisorRequestRow = typeof cosupervisorRequests.$inferSelect

export async function insertCosupervisorRequest(
  ex: Executor,
  r: Omit<
    typeof cosupervisorRequests.$inferInsert,
    "id" | "status" | "createdAt"
  >
): Promise<string> {
  const id = newId("csr")
  await ex
    .insert(cosupervisorRequests)
    .values({ ...r, id, status: "pending", createdAt: new Date() })
  return id
}

export async function getCosupervisorRequest(
  ex: Executor,
  id: string
): Promise<CosupervisorRequestRow | undefined> {
  const [r] = await ex
    .select()
    .from(cosupervisorRequests)
    .where(eq(cosupervisorRequests.id, id))
  return r
}

export async function lockCosupervisorRequest(
  ex: Executor,
  id: string
): Promise<CosupervisorRequestRow | undefined> {
  const [r] = await ex
    .select()
    .from(cosupervisorRequests)
    .where(eq(cosupervisorRequests.id, id))
    .for("update")
  return r
}

export async function pendingCosupervisorRequest(
  ex: Executor,
  researchId: string
): Promise<CosupervisorRequestRow | undefined> {
  const [r] = await ex
    .select()
    .from(cosupervisorRequests)
    .where(
      and(
        eq(cosupervisorRequests.researchId, researchId),
        eq(cosupervisorRequests.status, "pending")
      )
    )
  return r
}

export async function decideCosupervisorRequest(
  ex: Executor,
  id: string,
  d: { status: "approved" | "refused"; decidedBy: string; note: string | null }
): Promise<void> {
  await ex
    .update(cosupervisorRequests)
    .set({ ...d, decidedAt: new Date() })
    .where(eq(cosupervisorRequests.id, id))
}

/** Active supervisors of live institutes whose name, or any interest or skill, matches, with places used this year. */
export function searchSupervisors(
  ex: Executor,
  q: { query: string; exceptUserId: string; now: Date }
) {
  const like = `%${q.query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  return ex
    .select({
      userId: supervisors.userId,
      name: profiles.fullName,
      designation: supervisors.designation,
      interests: tagNamesSql(supervisors.userId, "interest"),
      // The short code ("PIC") keeps the picker line on one row.
      institute: institutes.code,
      places: supervisors.placesPerSession,
      used: sql<number>`(
        select count(*)::int from ${research}
        where ${research.supervisorId} = ${supervisors.userId} and ${acceptedThisYearSql(q.now)}
      )`,
    })
    .from(supervisors)
    .innerJoin(profiles, eq(profiles.id, supervisors.userId))
    .innerJoin(institutes, eq(institutes.id, supervisors.instituteId))
    .where(
      and(
        eq(institutes.stage, "live"),
        isNull(supervisors.deactivatedAt),
        ne(supervisors.userId, q.exceptUserId),
        or(
          ilike(profiles.fullName, like),
          sql`exists (
            select 1 from ${personTags} pt join ${tags} t on t.id = pt.tag_id
            where pt.user_id = ${supervisors.userId} and t.name ilike ${like}
          )`
        )
      )
    )
    .orderBy(asc(profiles.fullName))
    .limit(20)
}

/** Research the user co-supervises, newest change first. */
export function coSupervisedRows(ex: Executor, userId: string) {
  const lead = alias(profiles, "lead")
  const supervisor = alias(profiles, "supervisor")
  return ex
    .select({
      researchId: research.id,
      title: research.title,
      stage: research.stage,
      researchCode: research.researchCode,
      institute: institutes.name,
      leadName: lead.fullName,
      supervisorName: supervisor.fullName,
      updatedAt: research.updatedAt,
    })
    .from(research)
    .innerJoin(institutes, eq(institutes.id, research.instituteId))
    .leftJoin(lead, eq(lead.id, research.leadStudentId))
    .leftJoin(supervisor, eq(supervisor.id, research.supervisorId))
    .where(eq(research.coSupervisorId, userId))
    .orderBy(desc(research.updatedAt))
}

/** Outside co-supervisor requests waiting for this institute's admin, oldest first. */
export function pendingOutsideRequests(ex: Executor, instituteId: string) {
  const supervisor = alias(profiles, "supervisor")
  return ex
    .select({
      requestId: cosupervisorRequests.id,
      researchId: research.id,
      title: research.title,
      supervisorName: supervisor.fullName,
      name: cosupervisorRequests.name,
      email: cosupervisorRequests.email,
      organisation: cosupervisorRequests.organisation,
      designation: cosupervisorRequests.designation,
      reason: cosupervisorRequests.reason,
      createdAt: cosupervisorRequests.createdAt,
    })
    .from(cosupervisorRequests)
    .innerJoin(research, eq(research.id, cosupervisorRequests.researchId))
    .innerJoin(supervisor, eq(supervisor.id, cosupervisorRequests.requestedBy))
    .where(
      and(
        eq(research.instituteId, instituteId),
        eq(cosupervisorRequests.status, "pending")
      )
    )
    .orderBy(asc(cosupervisorRequests.createdAt))
}
