import { and, asc, desc, eq, inArray, isNull, lt, or } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { newId } from "@/domain/ids"
import {
  institutes,
  profiles,
  programs,
  research,
  similarityChecks,
  students,
  supervisionConfirmations,
  supervisionRequests,
} from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type RequestRow = typeof supervisionRequests.$inferSelect

export async function insertRequest(
  ex: Executor,
  r: { researchId: string; supervisorId: string }
): Promise<string> {
  const id = newId("sreq")
  await ex
    .insert(supervisionRequests)
    .values({ ...r, id, status: "pending", createdAt: new Date() })
  return id
}

export async function lockRequest(
  ex: Executor,
  id: string
): Promise<RequestRow | undefined> {
  const [r] = await ex
    .select()
    .from(supervisionRequests)
    .where(eq(supervisionRequests.id, id))
    .for("update")
  return r
}

export async function getRequest(
  ex: Executor,
  id: string
): Promise<RequestRow | undefined> {
  const [r] = await ex
    .select()
    .from(supervisionRequests)
    .where(eq(supervisionRequests.id, id))
  return r
}

export async function pendingRequestFor(
  ex: Executor,
  researchId: string
): Promise<RequestRow | undefined> {
  const [r] = await ex
    .select()
    .from(supervisionRequests)
    .where(
      and(
        eq(supervisionRequests.researchId, researchId),
        eq(supervisionRequests.status, "pending")
      )
    )
  return r
}

export async function decideRequest(
  ex: Executor,
  id: string,
  status: "accepted" | "declined" | "withdrawn",
  declineReason: string | null = null
): Promise<void> {
  await ex
    .update(supervisionRequests)
    .set({ status, declineReason, decidedAt: new Date() })
    .where(eq(supervisionRequests.id, id))
}

/** Returns true when this call made the confirmation (false if it already existed). */
export async function insertConfirmation(
  ex: Executor,
  c: { requestId: string; studentId: string; confirmedBy: string }
): Promise<boolean> {
  const rows = await ex
    .insert(supervisionConfirmations)
    .values({ ...c, confirmedAt: new Date() })
    .onConflictDoNothing()
    .returning({ id: supervisionConfirmations.studentId })
  return rows.length > 0
}

export function confirmationsFor(ex: Executor, requestId: string) {
  return ex
    .select({
      studentId: supervisionConfirmations.studentId,
      confirmedAt: supervisionConfirmations.confirmedAt,
    })
    .from(supervisionConfirmations)
    .where(eq(supervisionConfirmations.requestId, requestId))
}

/** The first confirmation by any supervisor locks the student's academic details. */
export async function markFirstConfirmed(
  ex: Executor,
  studentId: string,
  by: string
): Promise<void> {
  const at = new Date()
  await ex
    .update(students)
    .set({ firstConfirmedAt: at, firstConfirmedBy: by, updatedAt: at })
    .where(
      and(eq(students.userId, studentId), isNull(students.firstConfirmedAt))
    )
}

/** A supervisor's requests with what the list shows: student, title, check band and score. */
export function inboxRows(
  ex: Executor,
  supervisorId: string,
  status: "pending" | "decided"
) {
  const pending = status === "pending"
  return ex
    .select({
      requestId: supervisionRequests.id,
      researchId: research.id,
      status: supervisionRequests.status,
      title: research.title,
      keywords: research.keywords,
      stage: research.stage,
      band: similarityChecks.band,
      score: similarityChecks.overall,
      createdAt: supervisionRequests.createdAt,
      decidedAt: supervisionRequests.decidedAt,
      studentName: profiles.fullName,
      program: programs.code,
      semester: students.semester,
      enrollmentNo: students.enrollmentNo,
    })
    .from(supervisionRequests)
    .innerJoin(research, eq(research.id, supervisionRequests.researchId))
    .innerJoin(profiles, eq(profiles.id, research.leadStudentId))
    .leftJoin(students, eq(students.userId, research.leadStudentId))
    .leftJoin(programs, eq(programs.id, research.programId))
    .leftJoin(similarityChecks, eq(similarityChecks.id, research.latestCheckId))
    .where(
      and(
        eq(supervisionRequests.supervisorId, supervisorId),
        pending
          ? eq(supervisionRequests.status, "pending")
          : inArray(supervisionRequests.status, ["accepted", "declined"])
      )
    )
    .orderBy(
      pending
        ? asc(supervisionRequests.createdAt)
        : desc(supervisionRequests.decidedAt)
    )
    .limit(pending ? 200 : 50)
}

/**
 * Pending requests older than `createdBefore` and not reminded since `remindedBefore`, locked so
 * two overlapping runs never remind twice. With student, supervisor and institute for the email.
 */
export function lockStaleRequests(
  ex: Executor,
  createdBefore: Date,
  remindedBefore: Date
) {
  const supervisor = alias(profiles, "supervisor")
  return ex
    .select({
      id: supervisionRequests.id,
      createdAt: supervisionRequests.createdAt,
      instituteId: research.instituteId,
      instituteCode: institutes.code,
      studentName: profiles.fullName,
      supervisorName: supervisor.fullName,
    })
    .from(supervisionRequests)
    .innerJoin(research, eq(research.id, supervisionRequests.researchId))
    .innerJoin(institutes, eq(institutes.id, research.instituteId))
    .innerJoin(profiles, eq(profiles.id, research.leadStudentId))
    .innerJoin(supervisor, eq(supervisor.id, supervisionRequests.supervisorId))
    .where(
      and(
        eq(supervisionRequests.status, "pending"),
        lt(supervisionRequests.createdAt, createdBefore),
        or(
          isNull(supervisionRequests.remindedAt),
          lt(supervisionRequests.remindedAt, remindedBefore)
        )
      )
    )
    .orderBy(asc(supervisionRequests.createdAt))
    .for("update", { of: supervisionRequests, skipLocked: true })
}

export async function markReminded(
  ex: Executor,
  ids: Array<string>,
  at: Date
): Promise<void> {
  if (!ids.length) return
  await ex
    .update(supervisionRequests)
    .set({ remindedAt: at })
    .where(inArray(supervisionRequests.id, ids))
}

/** Every pending request at an institute, oldest first, with the two names an admin needs. */
export function pendingRequestsAt(ex: Executor, instituteId: string) {
  const supervisor = alias(profiles, "supervisor")
  return ex
    .select({
      createdAt: supervisionRequests.createdAt,
      studentName: profiles.fullName,
      supervisorName: supervisor.fullName,
    })
    .from(supervisionRequests)
    .innerJoin(research, eq(research.id, supervisionRequests.researchId))
    .innerJoin(profiles, eq(profiles.id, research.leadStudentId))
    .innerJoin(supervisor, eq(supervisor.id, supervisionRequests.supervisorId))
    .where(
      and(
        eq(research.instituteId, instituteId),
        eq(supervisionRequests.status, "pending")
      )
    )
    .orderBy(asc(supervisionRequests.createdAt))
}
