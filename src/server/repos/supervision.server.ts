import { and, eq, isNull } from "drizzle-orm"
import { newId } from "@/domain/ids"
import {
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
