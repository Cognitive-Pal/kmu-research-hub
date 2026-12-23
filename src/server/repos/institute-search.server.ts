import { and, asc, count, eq, inArray, sql } from "drizzle-orm"
import { OPEN_STAGES } from "@/domain/institute-choice"
import { institutes } from "../db/schema.server"
import type { SQL } from "drizzle-orm"
import type { Executor } from "../db/client.server"

const open = inArray(institutes.stage, [...OPEN_STAGES])

/** Every typed word must appear in the name, code or city; accents and case are ignored. */
function everyWord(q: string): SQL | undefined {
  const words = q.split(/[\s,]+/).filter(Boolean)
  if (!words.length) return undefined
  const haystack = sql`f_unaccent(${institutes.name} || ' ' || ${institutes.code} || ' ' || ${institutes.city})`
  return and(
    ...words.map(
      (w) =>
        sql`${haystack} ilike '%' || f_unaccent(${w.replace(/[\\%_]/g, "\\$&")}) || '%'`
    )
  )
}

/** Open institutes matching `q`, a code typed exactly first, then by name. */
export function searchOpenInstitutes(ex: Executor, q: string, limit: number) {
  return ex
    .select({
      id: institutes.id,
      name: institutes.name,
      code: institutes.code,
      city: institutes.city,
      status: institutes.status,
      live: sql<boolean>`${institutes.stage} = 'live'`,
    })
    .from(institutes)
    .where(and(open, everyWord(q)))
    .orderBy(
      sql`${institutes.code} = ${q.toUpperCase()} desc`,
      asc(institutes.name)
    )
    .limit(limit)
}

export async function countOpenInstitutes(ex: Executor, q: string) {
  const [r] = await ex
    .select({ n: count() })
    .from(institutes)
    .where(and(open, everyWord(q)))
  return r?.n ?? 0
}

/** One institute, if it is open. */
export async function openInstitute(ex: Executor, id: string) {
  const [i] = await ex
    .select({
      id: institutes.id,
      name: institutes.name,
      code: institutes.code,
      city: institutes.city,
      status: institutes.status,
      live: sql<boolean>`${institutes.stage} = 'live'`,
    })
    .from(institutes)
    .where(and(open, eq(institutes.id, id)))
  return i ?? null
}
