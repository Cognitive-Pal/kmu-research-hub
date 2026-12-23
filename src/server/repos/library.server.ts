import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { COMPARED_STAGES } from "@/domain/research"
import {
  cosupervisorRequests,
  files,
  institutes,
  profiles,
  programs,
  research,
  supervisors,
} from "../db/schema.server"
import type { SQL } from "drizzle-orm"
import type { PgSelect } from "drizzle-orm/pg-core"
import type { Executor } from "../db/client.server"
import type { LibrarySort } from "@/domain/library"

/** What the library shows: research sent to a supervisor (verified once approved) and archive records, unless hidden. */
export const inLibrary = and(
  or(inArray(research.stage, COMPARED_STAGES), eq(research.source, "archive")),
  eq(research.hidden, false)
)!

const supervisor = alias(profiles, "supervisor")
const programKey = sql<string>`coalesce(${programs.code}, ${research.programLabel})`
const programName = sql<string>`coalesce(${programs.name}, ${research.programLabel})`
const supervisorName = sql<
  string | null
>`coalesce(${supervisor.fullName}, ${research.supervisorName})`
const students = sql<string>`coalesce(${research.studentNames}, (
  select string_agg(p.full_name, ', ' order by m.role <> 'lead', m.responded_at)
  from research_members m join profiles p on p.id = m.user_id
  where m.research_id = ${research.id} and m.status = 'joined'), '')`

/** How the search text matches: full-text words, or trigram word similarity for typos. */
export type LibraryMatch =
  | { kind: "words"; q: string; prefix: string | null }
  | { kind: "typo"; titleNorm: string }

export type LibraryFilters = {
  match?: LibraryMatch
  programs?: Array<string>
  years?: Array<{ from: number; to: number }>
  supervisors?: Array<string>
  institutes?: Array<string>
  hasPdf?: boolean
}
type Facet = "program" | "year" | "supervisor" | "institute" | "hasPdf"

/** `prefix` comes from `prefixQuery` (domain), which leaves only letters, digits and its own operators. */
const prefixTsQuery = (prefix: string) =>
  sql`to_tsquery('english', f_unaccent(${prefix}))`

/** The typed words, or the same words with the last one still being typed. */
const tsQuery = (m: { q: string; prefix: string | null }) => {
  const words = sql`websearch_to_tsquery('english', f_unaccent(${m.q}))`
  return m.prefix ? sql`(${words} || ${prefixTsQuery(m.prefix)})` : words
}

function matches(m: LibraryMatch): SQL {
  return m.kind === "words"
    ? sql`${research.searchTsv} @@ ${tsQuery(m)}`
    : sql`${m.titleNorm} <% ${research.titleNorm}`
}

/** Every filter except `skip`, so a facet's counts ignore its own selection. */
function where(f: LibraryFilters, skip?: Facet): SQL {
  const conditions: Array<SQL | undefined> = [inLibrary]
  if (f.match) conditions.push(matches(f.match))
  if (f.programs?.length && skip !== "program")
    conditions.push(inArray(programKey, f.programs))
  if (f.years?.length && skip !== "year")
    conditions.push(
      or(
        ...f.years.map(
          (y) => sql`${research.year} between ${y.from} and ${y.to}`
        )
      )
    )
  if (f.supervisors?.length && skip !== "supervisor")
    conditions.push(inArray(supervisorName, f.supervisors))
  if (f.institutes?.length && skip !== "institute")
    conditions.push(inArray(institutes.code, f.institutes))
  if (f.hasPdf && skip !== "hasPdf")
    conditions.push(isNotNull(research.pdfFileId))
  return and(...conditions)!
}

/** The joins every library query shares. */
function withJoins<T extends PgSelect>(q: T) {
  return q
    .innerJoin(institutes, eq(institutes.id, research.instituteId))
    .leftJoin(programs, eq(programs.id, research.programId))
    .leftJoin(supervisor, eq(supervisor.id, research.supervisorId))
}

function orderFor(sort: LibrarySort, m: LibraryMatch | undefined): Array<SQL> {
  switch (sort) {
    case "relevance":
      if (m?.kind === "words")
        return [
          sql`ts_rank_cd(${research.searchTsv}, ${tsQuery(m)}) desc`,
          sql`${research.id}`,
        ]
      if (m?.kind === "typo")
        return [
          sql`word_similarity(${m.titleNorm}, ${research.titleNorm}) desc`,
          sql`${research.id}`,
        ]
      return orderFor("newest", m)
    case "newest":
      return [sql`${research.year} desc nulls last`, sql`${research.id}`]
    case "oldest":
      return [sql`${research.year} asc nulls last`, sql`${research.id}`]
    case "title":
      return [sql`${research.title} asc`, sql`${research.id}`]
  }
}

export function libraryPage(
  ex: Executor,
  f: LibraryFilters,
  sort: LibrarySort,
  { offset, limit }: { offset: number; limit: number }
) {
  return withJoins(
    ex
      .select({
        id: research.id,
        researchCode: research.researchCode,
        source: research.source,
        stage: research.stage,
        title: research.title,
        abstract: research.abstract,
        students,
        supervisor: supervisorName,
        program: sql<string | null>`${programKey}`,
        institute: institutes.code,
        instituteName: institutes.name,
        coSupervisor: sql<string | null>`(select p.full_name from ${profiles} p
          where p.id = ${research.coSupervisorId})`,
        year: research.year,
        hasPdf: sql<boolean>`${research.pdfFileId} is not null`,
      })
      .from(research)
      .$dynamic()
  )
    .where(where(f))
    .orderBy(...orderFor(sort, f.match))
    .offset(offset)
    .limit(limit)
}

export async function libraryCount(ex: Executor, f: LibraryFilters) {
  const [r] = await withJoins(
    ex
      .select({
        n: sql<number>`count(*)::int`,
      })
      .from(research)
      .$dynamic()
  ).where(where(f))
  return r?.n ?? 0
}

/** Counts per program, supervisor or institute over the filtered set (ignoring its own filter). */
export function facetCounts(
  ex: Executor,
  f: LibraryFilters,
  facet: "program" | "supervisor" | "institute"
) {
  const key = {
    program: programKey,
    supervisor: supervisorName,
    institute: sql<string>`${institutes.code}`,
  }[facet]
  const label = {
    program: sql<string>`min(${programName})`,
    supervisor: sql<string>`min(${supervisorName})`,
    institute: sql<string>`min(${institutes.name})`,
  }[facet]
  return withJoins(
    ex
      .select({
        // Never null: rows without the key are filtered out below.
        value: sql<string>`${key}`,
        label,
        count: sql<number>`count(*)::int`,
      })
      .from(research)
      .$dynamic()
  )
    .where(and(where(f, facet), isNotNull(key)))
    .groupBy(key)
    .orderBy(desc(sql`count(*)`), sql`2`)
    .limit(50)
}

/**
 * Every value each library filter can take, whatever the records: institutes that joined or
 * are joining, program codes in use, active supervisors. The filters never depend on the data.
 */
export async function filterOptions(ex: Executor) {
  const [institute, program, supervisor] = await Promise.all([
    ex
      .select({ value: institutes.code, label: institutes.name })
      .from(institutes)
      .where(notInArray(institutes.stage, ["requested", "declined"]))
      .orderBy(asc(institutes.name)),
    ex
      .select({
        value: programs.code,
        label: sql<string>`min(${programs.name})`,
      })
      .from(programs)
      .where(eq(programs.active, true))
      .groupBy(programs.code)
      .orderBy(sql`2`),
    ex
      .selectDistinct({ value: profiles.fullName, label: profiles.fullName })
      .from(supervisors)
      .innerJoin(profiles, eq(profiles.id, supervisors.userId))
      .where(isNull(supervisors.deactivatedAt))
      .orderBy(profiles.fullName),
  ])
  return { institute, program, supervisor }
}

/** One count per year range, in the order given. */
export async function yearCounts(
  ex: Executor,
  f: LibraryFilters,
  ranges: Array<{ from: number; to: number }>
): Promise<Array<number>> {
  const counts = sql.join(
    ranges.map(
      (y) =>
        sql`count(*) filter (where ${research.year} between ${y.from} and ${y.to})::int`
    ),
    sql`, `
  )
  const [r] = await withJoins(
    ex
      .select({
        counts: sql<Array<number>>`array[${counts}]`,
      })
      .from(research)
      .$dynamic()
  ).where(where(f, "year"))
  return r?.counts ?? ranges.map(() => 0)
}

export async function pdfCount(ex: Executor, f: LibraryFilters) {
  const [r] = await withJoins(
    ex
      .select({
        n: sql<number>`count(*)::int`,
      })
      .from(research)
      .$dynamic()
  ).where(and(where(f, "hasPdf"), isNotNull(research.pdfFileId)))
  return r?.n ?? 0
}

const coSupervisor = alias(profiles, "co_supervisor")
const supervisorStaff = alias(supervisors, "supervisor_staff")
const coSupervisorStaff = alias(supervisors, "co_supervisor_staff")

/** One library record by Research ID or archive id, with its people, institute and PDF size. */
export async function libraryRecord(
  ex: Executor,
  by: { code: string } | { archiveId: string }
) {
  const [r] = await ex
    .select({
      research,
      instituteCode: institutes.code,
      instituteName: institutes.name,
      instituteCity: institutes.city,
      programCode: programs.code,
      programName: programs.name,
      supervisorName: supervisor.fullName,
      supervisorDesignation: supervisorStaff.designation,
      coSupervisorName: coSupervisor.fullName,
      coSupervisorDesignation: coSupervisorStaff.designation,
      // A co-supervisor from outside KMU has no staff row: the approved request says who they are.
      outsideCoSupervisorRole: sql<
        string | null
      >`(select cr.designation || ', ' || cr.organisation
        from ${cosupervisorRequests} cr
        where cr.research_id = ${research.id} and cr.status = 'approved'
        order by cr.decided_at desc limit 1)`,
      pdfSizeBytes: files.sizeBytes,
    })
    .from(research)
    .innerJoin(institutes, eq(institutes.id, research.instituteId))
    .leftJoin(programs, eq(programs.id, research.programId))
    .leftJoin(supervisor, eq(supervisor.id, research.supervisorId))
    .leftJoin(
      supervisorStaff,
      eq(supervisorStaff.userId, research.supervisorId)
    )
    .leftJoin(coSupervisor, eq(coSupervisor.id, research.coSupervisorId))
    .leftJoin(
      coSupervisorStaff,
      eq(coSupervisorStaff.userId, research.coSupervisorId)
    )
    .leftJoin(files, eq(files.id, research.pdfFileId))
    .where(
      and(
        inLibrary,
        "code" in by
          ? or(
              eq(research.researchCode, by.code),
              // Research without a Research ID yet opens by its own id.
              and(
                eq(research.id, by.code),
                eq(research.source, "submitted"),
                isNull(research.researchCode)
              )
            )
          : and(eq(research.id, by.archiveId), eq(research.source, "archive"))
      )
    )
  return r
}

/** Up to three library records closest in meaning, for "Related research". */
export function relatedRecords(ex: Executor, id: string) {
  const self = sql`(select embedding from research where id = ${id})`
  return ex
    .select({
      id: research.id,
      researchCode: research.researchCode,
      source: research.source,
      title: research.title,
      year: research.year,
    })
    .from(research)
    .where(and(inLibrary, ne(research.id, id), isNotNull(research.embedding)))
    .orderBy(sql`${research.embedding} <=> ${self}`)
    .limit(3)
}

/** A library record's PDF, for downloads and replacements. */
export async function libraryPdf(ex: Executor, researchId: string) {
  const [r] = await ex
    .select({
      id: research.id,
      instituteId: research.instituteId,
      researchCode: research.researchCode,
      title: research.title,
      pdfFileId: research.pdfFileId,
      objectKey: files.objectKey,
    })
    .from(research)
    .leftJoin(files, eq(files.id, research.pdfFileId))
    .where(and(inLibrary, eq(research.id, researchId)))
  return r
}

/** Points the record at a new PDF and returns the file it replaced, if any. */
export async function setResearchPdf(
  ex: Executor,
  researchId: string,
  fileId: string
): Promise<string | null> {
  const [before] = await ex
    .select({ pdfFileId: research.pdfFileId })
    .from(research)
    .where(eq(research.id, researchId))
    .for("update")
  await ex
    .update(research)
    .set({ pdfFileId: fileId, updatedAt: new Date() })
    .where(eq(research.id, researchId))
  return before?.pdfFileId ?? null
}

/** The most used keywords of library records from `sinceYear` on, case ignored. */
export async function popularKeywords(
  ex: Executor,
  sinceYear: number,
  limit: number
): Promise<Array<string>> {
  const rows = await ex.execute<{ keyword: string }>(sql`
    select min(k) as keyword
    from ${research}, unnest(${research.keywords}) as k
    where ${inLibrary} and ${research.year} >= ${sinceYear}
    group by lower(k)
    order by count(*) desc, lower(k)
    limit ${limit}`)
  return rows.rows.map((r) => r.keyword)
}

/** Titles for the search box's suggestions, best match first. */
export function librarySuggestions(
  ex: Executor,
  prefix: string,
  limit: number
) {
  const query = prefixTsQuery(prefix)
  return ex
    .select({
      id: research.id,
      researchCode: research.researchCode,
      source: research.source,
      title: research.title,
      year: research.year,
    })
    .from(research)
    .where(and(inLibrary, sql`${research.searchTsv} @@ ${query}`))
    .orderBy(sql`ts_rank_cd(${research.searchTsv}, ${query}) desc`, research.id)
    .limit(limit)
}
