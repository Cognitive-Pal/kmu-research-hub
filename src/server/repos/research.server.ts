import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm"
import { karachiYear } from "@/domain/dates"
import { newId } from "@/domain/ids"
import {
  profiles,
  programs,
  research,
  researchEvents,
  researchMembers,
  similarityChecks,
  students,
  supervisors,
} from "../db/schema.server"
import { joinedMembers, liveMembership } from "./members.server"
import { tagNamesSql } from "./tags.server"
import type { Executor } from "../db/client.server"
import type { EventData } from "@/domain/research-events"
import type { Stage } from "@/domain/research"

export type ResearchRow = typeof research.$inferSelect

/** The lead and joined co-authors are members; invited students are not yet. */
export async function isResearchMember(
  ex: Executor,
  researchId: string,
  userId: string
): Promise<boolean> {
  const m = await liveMembership(ex, researchId, userId)
  return m?.status === "joined"
}

/** The students a supervisor confirms before accepting: every joined member, lead first. */
export async function studentsToConfirm(
  ex: Executor,
  researchId: string
): Promise<Array<string>> {
  const rows = await joinedMembers(ex, [researchId])
  return rows.map((m) => m.userId)
}

export async function getResearch(
  ex: Executor,
  id: string
): Promise<ResearchRow | undefined> {
  const [r] = await ex.select().from(research).where(eq(research.id, id))
  return r
}

/** Locks the row until the transaction ends, so two decisions on one research run one after the other. */
export async function lockResearch(
  ex: Executor,
  id: string
): Promise<ResearchRow | undefined> {
  const [r] = await ex
    .select()
    .from(research)
    .where(eq(research.id, id))
    .for("update")
  return r
}

/** The research the student has joined that is in an active stage, if any (at most one, by index). */
export async function activeResearchOf(
  ex: Executor,
  studentId: string
): Promise<ResearchRow | undefined> {
  const [row] = await ex
    .select({ r: research })
    .from(research)
    .innerJoin(researchMembers, eq(researchMembers.researchId, research.id))
    .where(
      and(
        eq(researchMembers.userId, studentId),
        eq(researchMembers.status, "joined"),
        eq(researchMembers.active, true)
      )
    )
  return row?.r
}

export async function insertResearch(
  ex: Executor,
  r: Omit<
    typeof research.$inferInsert,
    "id" | "source" | "stage" | "version" | "createdAt" | "updatedAt"
  >
): Promise<string> {
  const id = newId("res")
  const at = new Date()
  await ex.insert(research).values({
    ...r,
    id,
    source: "submitted",
    stage: "draft",
    version: 1,
    createdAt: at,
    updatedAt: at,
  })
  return id
}

/**
 * Applies the patch and bumps the version. With `expectedVersion`, only when the row still has it.
 * Returns the new version, or null when the row changed in between.
 */
export async function updateResearch(
  ex: Executor,
  id: string,
  patch: Partial<
    Omit<ResearchRow, "id" | "source" | "version" | "createdAt" | "updatedAt">
  >,
  expectedVersion?: number
): Promise<number | null> {
  const [r] = await ex
    .update(research)
    .set({
      ...patch,
      version: sql`${research.version} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(research.id, id),
        expectedVersion === undefined
          ? undefined
          : eq(research.version, expectedVersion)
      )
    )
    .returning({ version: research.version })
  return r?.version ?? null
}

export async function insertEvent(
  ex: Executor,
  e: {
    researchId: string
    actorId: string | null
    kind: string
    data?: Record<string, unknown>
  }
): Promise<void> {
  await ex.insert(researchEvents).values({
    id: newId("evt"),
    ...e,
    data: e.data ?? null,
    createdAt: new Date(),
  })
}

export function researchEventsOf(ex: Executor, researchId: string) {
  return ex
    .select({
      id: researchEvents.id,
      kind: researchEvents.kind,
      // Events only ever store flat values (ids, notes, scores).
      data: sql<EventData | null>`${researchEvents.data}`,
      at: researchEvents.createdAt,
      actorName: profiles.fullName,
    })
    .from(researchEvents)
    .leftJoin(profiles, eq(profiles.id, researchEvents.actorId))
    .where(eq(researchEvents.researchId, researchId))
    .orderBy(asc(researchEvents.createdAt))
}

/** Research accepted this Karachi year and still alive: what uses a supervisor's places. */
export const acceptedThisYearSql = (now: Date) => sql`
  extract(year from ${research.acceptedAt} at time zone 'Asia/Karachi') = ${karachiYear(now)}
  and ${research.stage} not in ('rejected', 'withdrawn')`

/** Research the supervisor accepted this calendar year (Karachi) and that is still alive. Groups count once (one row). */
export async function acceptedThisYear(
  ex: Executor,
  supervisorId: string,
  now: Date
): Promise<number> {
  const [r] = await ex
    .select({ n: sql<number>`count(*)::int` })
    .from(research)
    .where(
      and(eq(research.supervisorId, supervisorId), acceptedThisYearSql(now))
    )
  return r?.n ?? 0
}

/** Active supervisors of an institute with how many places they have used this year, by name. */
export function supervisorsWithPlaces(
  ex: Executor,
  instituteId: string,
  now: Date
) {
  return ex
    .select({
      userId: supervisors.userId,
      name: profiles.fullName,
      designation: supervisors.designation,
      interests: tagNamesSql(supervisors.userId, "interest"),
      places: supervisors.placesPerSession,
      used: sql<number>`(
        select count(*)::int from ${research}
        where ${research.supervisorId} = ${supervisors.userId} and ${acceptedThisYearSql(now)}
      )`,
    })
    .from(supervisors)
    .innerJoin(profiles, eq(profiles.id, supervisors.userId))
    .where(
      and(
        eq(supervisors.instituteId, instituteId),
        isNull(supervisors.deactivatedAt)
      )
    )
    .orderBy(asc(profiles.fullName))
}

/** Locks the supervisor row, so two acceptances cannot both take the last place. */
export async function lockSupervisor(ex: Executor, userId: string) {
  const [s] = await ex
    .select()
    .from(supervisors)
    .where(eq(supervisors.userId, userId))
    .for("update")
  return s
}

export async function setEmbedding(
  ex: Executor,
  id: string,
  embedding: Array<number>,
  model: string
): Promise<void> {
  await ex
    .update(research)
    .set({ embedding, embeddingModel: model })
    .where(eq(research.id, id))
}

/** Research a supervisor has accepted, in the given stages, newest change first. */
export function supervisedRows(
  ex: Executor,
  supervisorId: string,
  stages: Array<Stage>
) {
  return ex
    .select({
      researchId: research.id,
      title: research.title,
      stage: research.stage,
      researchCode: research.researchCode,
      updatedAt: research.updatedAt,
      acceptedAt: research.acceptedAt,
      approvedAt: research.approvedAt,
      studentName: profiles.fullName,
      program: programs.code,
      semester: students.semester,
      enrollmentNo: students.enrollmentNo,
      band: similarityChecks.band,
      score: similarityChecks.overall,
    })
    .from(research)
    .innerJoin(profiles, eq(profiles.id, research.leadStudentId))
    .leftJoin(students, eq(students.userId, research.leadStudentId))
    .leftJoin(programs, eq(programs.id, research.programId))
    .leftJoin(similarityChecks, eq(similarityChecks.id, research.latestCheckId))
    .where(
      and(
        eq(research.supervisorId, supervisorId),
        inArray(research.stage, stages)
      )
    )
    .orderBy(desc(research.updatedAt))
}

/** Submitted research started this Karachi year at an institute, counted by stage. */
export function researchByStage(ex: Executor, instituteId: string, now: Date) {
  return ex
    .select({ stage: research.stage, n: sql<number>`count(*)::int` })
    .from(research)
    .where(
      and(
        eq(research.instituteId, instituteId),
        eq(research.source, "submitted"),
        sql`extract(year from ${research.createdAt} at time zone 'Asia/Karachi') = ${karachiYear(now)}`
      )
    )
    .groupBy(research.stage)
}
