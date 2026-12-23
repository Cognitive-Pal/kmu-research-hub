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
import { INSTITUTE_PAGE_SIZE } from "@/domain/institutes"
import {
  institutes,
  memberships,
  programs,
  research,
  students,
} from "../db/schema.server"
import { escapeLike } from "./tags.server"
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

/** At most this many search words count, so a pasted paragraph stays one cheap query. */
const SEARCH_WORDS = 8

/** Every word of `q` must appear in the name, code or city. */
function listFilter(f: { stage?: Stage; q: string }) {
  const words = f.q.split(/\s+/).filter(Boolean).slice(0, SEARCH_WORDS)
  return and(
    f.stage ? eq(institutes.stage, f.stage) : undefined,
    ...words.map((w) => {
      const like = `%${escapeLike(w)}%`
      return or(
        ilike(institutes.name, like),
        ilike(institutes.code, like),
        ilike(institutes.city, like)
      )
    })
  )
}

const activeAdmins = sql<number>`(select count(*)::int from ${memberships} m
  where m.institute_id = ${institutes}.id and m.role = 'institute_admin' and m.status = 'active')`

/**
 * One page of the KMU admin's institute list, requests to review first, with live numbers;
 * `research` counts approved and completed titles. The subqueries name `${institutes}.id`
 * in full: Drizzle drops the table from a bare column here.
 */
export function institutesWithCounts(
  ex: Executor,
  f: { stage?: Stage; q: string; page: number }
) {
  return ex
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
      admins: activeAdmins,
    })
    .from(institutes)
    .where(listFilter(f))
    .orderBy(
      sql`${institutes.stage} = 'requested' desc`,
      asc(institutes.name),
      asc(institutes.id)
    )
    .limit(INSTITUTE_PAGE_SIZE)
    .offset((f.page - 1) * INSTITUTE_PAGE_SIZE)
}

/**
 * How many institutes match the list's filter, and how many of those lack an admin.
 * Requests and declined institutes never have one, as in `needsAdmin` in institutes-table.tsx.
 */
export async function instituteListTotals(
  ex: Executor,
  f: { stage?: Stage; q: string }
) {
  const [row] = await ex
    .select({
      total: count(),
      withoutAdmin: sql<number>`(count(*) filter (where ${institutes.stage} not in ('requested', 'declined') and ${activeAdmins} = 0))::int`,
    })
    .from(institutes)
    .where(listFilter(f))
  return row ?? { total: 0, withoutAdmin: 0 }
}

/** Students who finished their details at a listed institute. */
export function registeredStudents(ex: Executor) {
  return ex.$count(
    students,
    and(isNotNull(students.instituteId), isNotNull(students.detailsCompletedAt))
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
    .orderBy(asc(institutes.code))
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
