import { and, asc, eq, inArray } from "drizzle-orm"
import { institutes, programs } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export async function getInstitute(ex: Executor, id: string) {
  const [i] = await ex.select().from(institutes).where(eq(institutes.id, id))
  return i
}

export function liveInstitutes(ex: Executor) {
  return ex
    .select({
      id: institutes.id,
      name: institutes.name,
      code: institutes.code,
      status: institutes.status,
      city: institutes.city,
    })
    .from(institutes)
    .where(eq(institutes.stage, "live"))
    .orderBy(asc(institutes.code))
}

export function activePrograms(ex: Executor, instituteIds: Array<string>) {
  if (!instituteIds.length) return Promise.resolve([])
  return ex
    .select({
      id: programs.id,
      instituteId: programs.instituteId,
      name: programs.name,
      code: programs.code,
      level: programs.level,
    })
    .from(programs)
    .where(
      and(
        inArray(programs.instituteId, instituteIds),
        eq(programs.active, true)
      )
    )
    .orderBy(asc(programs.name))
}

export async function getProgram(ex: Executor, id: string) {
  const [p] = await ex.select().from(programs).where(eq(programs.id, id))
  return p
}
