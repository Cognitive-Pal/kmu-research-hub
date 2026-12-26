import { and, eq, isNull } from "drizzle-orm"
import { karachiYear } from "@/domain/dates"
import { formatResearchId } from "@/domain/research"
import { AppError } from "@/lib/app-error"
import { institutes, programs } from "../db/schema.server"
import { nextCounter } from "../repos/counters.server"
import type { Tx } from "../db/client.server"

/** The only place Research IDs are made. Call inside the approval transaction. */
export async function issueResearchId(
  tx: Tx,
  r: { id: string; instituteId: string; programId: string | null },
  at: Date
): Promise<string> {
  if (!r.programId)
    throw new AppError(
      "VALIDATION",
      "The lead student has not chosen a listed program. Ask the institute admin to set it, then approve again."
    )
  const [i] = await tx
    .select({ code: institutes.code })
    .from(institutes)
    .where(eq(institutes.id, r.instituteId))
  const [p] = await tx
    .select({ code: programs.code })
    .from(programs)
    .where(eq(programs.id, r.programId))
  if (!i || !p)
    throw new AppError("NOT_FOUND", "Institute or program not found.")
  const year = karachiYear(at)
  const n = await nextCounter(tx, `RID:${r.instituteId}:${r.programId}:${year}`)
  // Once an ID uses the codes, they can never change.
  await tx
    .update(institutes)
    .set({ codeLockedAt: at })
    .where(
      and(eq(institutes.id, r.instituteId), isNull(institutes.codeLockedAt))
    )
  await tx
    .update(programs)
    .set({ codeLockedAt: at })
    .where(and(eq(programs.id, r.programId), isNull(programs.codeLockedAt)))
  return formatResearchId(i.code, p.code, year, n)
}
