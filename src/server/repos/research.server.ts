import { and, eq } from "drizzle-orm"
import { research } from "../db/schema.server"
import type { Executor } from "../db/client.server"

/** The lead student counts as a member; plan 05 adds joined co-authors. */
export async function isResearchMember(
  ex: Executor,
  researchId: string,
  userId: string
): Promise<boolean> {
  const [row] = await ex
    .select({ id: research.id })
    .from(research)
    .where(and(eq(research.id, researchId), eq(research.leadStudentId, userId)))
  return Boolean(row)
}
