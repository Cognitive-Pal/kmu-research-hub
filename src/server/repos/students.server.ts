import { and, eq, ne } from "drizzle-orm"
import { students } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type StudentRow = typeof students.$inferSelect

export async function getStudent(
  ex: Executor,
  userId: string
): Promise<StudentRow | undefined> {
  const [s] = await ex
    .select()
    .from(students)
    .where(eq(students.userId, userId))
  return s
}

/** The empty row a new account starts with. Does nothing if it exists. */
export async function insertStudentShell(ex: Executor, userId: string) {
  const at = new Date()
  await ex
    .insert(students)
    .values({ userId, createdAt: at, updatedAt: at })
    .onConflictDoNothing()
}

export async function updateStudent(
  ex: Executor,
  userId: string,
  patch: Partial<Omit<StudentRow, "userId" | "createdAt" | "updatedAt">>
) {
  await ex
    .update(students)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(students.userId, userId))
}

export async function enrollmentTaken(
  ex: Executor,
  instituteId: string,
  enrollmentNo: string,
  userId: string
): Promise<boolean> {
  const [r] = await ex
    .select({ id: students.userId })
    .from(students)
    .where(
      and(
        eq(students.instituteId, instituteId),
        eq(students.enrollmentNo, enrollmentNo),
        ne(students.userId, userId)
      )
    )
    .limit(1)
  return Boolean(r)
}

/** Whether another account already holds this CNIC or B-Form number. */
export async function cnicTaken(
  ex: Executor,
  cnic: string,
  userId: string
): Promise<boolean> {
  const [r] = await ex
    .select({ id: students.userId })
    .from(students)
    .where(and(eq(students.cnic, cnic), ne(students.userId, userId)))
    .limit(1)
  return Boolean(r)
}
