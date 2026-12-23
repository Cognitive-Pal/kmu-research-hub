import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm"
import { newId } from "@/domain/ids"
import {
  institutes,
  memberships,
  programs,
  research,
  students,
} from "../db/schema.server"
import type { Executor } from "../db/client.server"
import type { ProgramLevel } from "@/domain/students"

type InstituteStage = (typeof institutes.$inferSelect)["stage"]

export async function getInstitute(ex: Executor, id: string) {
  const [i] = await ex.select().from(institutes).where(eq(institutes.id, id))
  return i
}

/** Institutes people can register for, A to Z by code. Students need live ones; faculty may join while setting up. */
export function registrableInstitutes(
  ex: Executor,
  stages: Array<InstituteStage> = ["live"]
) {
  return ex
    .select({
      id: institutes.id,
      name: institutes.name,
      code: institutes.code,
      status: institutes.status,
      city: institutes.city,
    })
    .from(institutes)
    .where(inArray(institutes.stage, stages))
    .orderBy(asc(institutes.name))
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

export type InstituteRow = typeof institutes.$inferSelect
export type Stage = InstituteRow["stage"]

export async function insertInstitute(
  ex: Executor,
  i: Omit<InstituteRow, "createdAt" | "updatedAt" | "codeLockedAt" | "liveAt">
) {
  const at = new Date()
  await ex.insert(institutes).values({ ...i, createdAt: at, updatedAt: at })
}

export async function updateInstitute(
  ex: Executor,
  id: string,
  patch: Partial<Omit<InstituteRow, "id" | "createdAt" | "updatedAt">>
) {
  await ex
    .update(institutes)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(institutes.id, id))
}

/** Whether another institute already uses this code. */
export async function codeTaken(
  ex: Executor,
  code: string,
  exceptId?: string
): Promise<boolean> {
  const [i] = await ex
    .select({ id: institutes.id })
    .from(institutes)
    .where(
      and(
        eq(institutes.code, code),
        exceptId ? ne(institutes.id, exceptId) : undefined
      )
    )
  return Boolean(i)
}

export async function instituteIdByCode(
  ex: Executor,
  code: string
): Promise<string | undefined> {
  const [i] = await ex
    .select({ id: institutes.id })
    .from(institutes)
    .where(eq(institutes.code, code))
  return i?.id
}

/**
 * Every institute with its live numbers; `research` counts approved and completed titles.
 * The subqueries name `${institutes}.id` in full: Drizzle drops the table from a bare column here.
 */
export function institutesWithCounts(
  ex: Executor,
  f: { stage?: Stage; search?: string }
) {
  const like = f.search ? `%${f.search}%` : undefined
  return (
    ex
      .select({
        id: institutes.id,
        name: institutes.name,
        code: institutes.code,
        status: institutes.status,
        city: institutes.city,
        stage: institutes.stage,
        requestRef: institutes.requestRef,
        createdAt: institutes.createdAt,
        programs: sql<number>`(select count(*)::int from ${programs} p
        where p.institute_id = ${institutes}.id and p.active)`,
        supervisors: sql<number>`(select count(*)::int from ${memberships} m
        where m.institute_id = ${institutes}.id and m.role = 'supervisor' and m.status = 'active')`,
        students: sql<number>`(select count(*)::int from ${students} s
        where s.institute_id = ${institutes}.id and s.details_completed_at is not null)`,
        research: sql<number>`(select count(*)::int from ${research} r
        where r.institute_id = ${institutes}.id and r.stage in ('title_approved', 'completed'))`,
        admins: sql<number>`(select count(*)::int from ${memberships} m
        where m.institute_id = ${institutes}.id and m.role = 'institute_admin' and m.status = 'active')`,
      })
      .from(institutes)
      .where(
        and(
          f.stage ? eq(institutes.stage, f.stage) : undefined,
          like
            ? or(ilike(institutes.name, like), ilike(institutes.code, like))
            : undefined
        )
      )
      // Requests to review first.
      .orderBy(
        sql`${institutes.stage} = 'requested' desc`,
        asc(institutes.name)
      )
  )
}

export async function stageCounts(ex: Executor) {
  const rows = await ex
    .select({ stage: institutes.stage, n: count() })
    .from(institutes)
    .groupBy(institutes.stage)
  const out: Record<Stage, number> = {
    requested: 0,
    setting_up: 0,
    live: 0,
    suspended: 0,
    declined: 0,
  }
  for (const r of rows) out[r.stage] = r.n
  return out
}

/** Students who typed an institute that is not on the list, grouped by name, most asked first. */
export function unlistedInstitutes(ex: Executor, limit = 10) {
  const key = sql`lower(${students.otherInstituteName})`
  return ex
    .select({
      name: sql<string>`min(${students.otherInstituteName})`,
      city: sql<string | null>`min(${students.otherInstituteCity})`,
      students: count(),
    })
    .from(students)
    .where(
      and(isNull(students.instituteId), isNotNull(students.otherInstituteName))
    )
    .groupBy(key)
    .orderBy(desc(count()), asc(key))
    .limit(limit)
}

/** Every institute's name, code and city, to tell which listed institutes are already in. */
export function instituteNamesAndCodes(ex: Executor) {
  return ex
    .select({
      id: institutes.id,
      name: institutes.name,
      code: institutes.code,
      city: institutes.city,
    })
    .from(institutes)
}

export async function instituteByRef(ex: Executor, ref: string) {
  const [i] = await ex
    .select()
    .from(institutes)
    .where(eq(institutes.requestRef, ref))
  return i
}

/** Whether another institute, not declined, has this name (case ignored). */
export async function nameTaken(
  ex: Executor,
  name: string,
  exceptId: string
): Promise<boolean> {
  const [i] = await ex
    .select({ id: institutes.id })
    .from(institutes)
    .where(
      and(
        sql`lower(${institutes.name}) = ${name.toLowerCase()}`,
        ne(institutes.id, exceptId),
        ne(institutes.stage, "declined")
      )
    )
  return Boolean(i)
}

export async function insertPrograms(
  ex: Executor,
  instituteId: string,
  list: Array<{
    name: string
    code: string
    level: ProgramLevel
    active?: boolean
  }>
) {
  if (!list.length) return
  const at = new Date()
  await ex.insert(programs).values(
    list.map((p) => ({
      name: p.name,
      code: p.code,
      level: p.level,
      active: p.active ?? true,
      id: newId("prg"),
      instituteId,
      createdAt: at,
      updatedAt: at,
    }))
  )
}

export function institutePrograms(ex: Executor, instituteId: string) {
  return ex
    .select()
    .from(programs)
    .where(eq(programs.instituteId, instituteId))
    .orderBy(asc(programs.name))
}

export async function updateProgram(
  ex: Executor,
  id: string,
  patch: { name: string; code: string; level: ProgramLevel; active: boolean }
) {
  await ex
    .update(programs)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(programs.id, id))
}

/** Active programs and active supervisors: what the setup checklist counts. */
export async function setupNumbers(ex: Executor, instituteId: string) {
  const [activePrograms, supervisors] = await Promise.all([
    ex.$count(
      programs,
      and(eq(programs.instituteId, instituteId), eq(programs.active, true))
    ),
    ex.$count(
      memberships,
      and(
        eq(memberships.instituteId, instituteId),
        eq(memberships.role, "supervisor"),
        eq(memberships.status, "active")
      )
    ),
  ])
  return { activePrograms, supervisors }
}
