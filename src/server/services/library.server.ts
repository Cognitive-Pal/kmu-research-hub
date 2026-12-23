import { karachiYear } from "@/domain/dates"
import {
  PAGE_SIZE,
  formatCitation,
  libraryQuery,
  librarySuggestQuery,
  prefixQuery,
  splitNames,
  yearBuckets,
  yearRanges,
} from "@/domain/library"
import { withCounts } from "@/domain/facets"
import { isVerified } from "@/domain/research"
import { normaliseTitle } from "@/domain/text"
import { AppError } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import {
  facetCounts,
  filterOptions,
  libraryCount,
  libraryPage,
  libraryRecord,
  librarySuggestions,
  pdfCount,
  popularKeywords,
  relatedRecords,
  yearCounts,
} from "../repos/library.server"
import { joinedMembers } from "../repos/members.server"
import { getRules } from "../repos/rules.server"
import type { LibraryFilters, LibraryMatch } from "../repos/library.server"
import type { Viewer } from "@/domain/authz"
import type { LibraryQuery } from "@/domain/library"
import type { UniversityRules } from "@/domain/rules"
import type { Deps } from "../deps.server"

export type Facet = { value: string; label: string; count: number }
const SNIPPET = 240
const POPULAR = 4

function snippet(text: string | null) {
  if (!text || text.length <= SNIPPET) return text ?? ""
  return `${text.slice(0, text.lastIndexOf(" ", SNIPPET) || SNIPPET)}…`
}

/** Library search: one page of results, facet counts and, after a typo fallback, the best title. */
export async function searchLibrary(deps: Deps, input: LibraryQuery) {
  const q = parseInput(libraryQuery, input)
  const page = q.page ?? 1
  const filters: LibraryFilters = {
    programs: q.program,
    years: q.year && yearRanges(q.year),
    supervisors: q.supervisor,
    institutes: q.institute,
    hasPdf: q.hasPdf,
  }
  let match: LibraryMatch | undefined = q.q
    ? { kind: "words", q: q.q, prefix: prefixQuery(q.q) }
    : undefined
  let total = await libraryCount(deps.db, { ...filters, match })
  let fallback = false
  if (q.q && total === 0) {
    match = { kind: "typo", titleNorm: normaliseTitle(q.q) }
    total = Math.min(
      await libraryCount(deps.db, { ...filters, match }),
      PAGE_SIZE
    )
    fallback = true
  }
  const f = { ...filters, match }
  const sort = fallback
    ? "relevance"
    : (q.sort ?? (q.q ? "relevance" : "newest"))
  const offset = fallback ? 0 : (page - 1) * PAGE_SIZE

  const thisYear = karachiYear(deps.ports.now())
  const buckets = yearBuckets(thisYear)
  const [
    rows,
    program,
    supervisor,
    institute,
    years,
    hasPdf,
    popular,
    all,
    options,
  ] = await Promise.all([
    libraryPage(deps.db, f, sort, { offset, limit: PAGE_SIZE }),
    facetCounts(deps.db, f, "program"),
    facetCounts(deps.db, f, "supervisor"),
    facetCounts(deps.db, f, "institute"),
    yearCounts(deps.db, f, yearRanges(buckets.map((b) => b.value))),
    pdfCount(deps.db, f),
    popularKeywords(deps.db, thisYear - 1, POPULAR),
    libraryCount(deps.db, {}),
    filterOptions(deps.db),
  ])

  return {
    total,
    libraryTotal: all,
    page: fallback ? 1 : page,
    results: rows.map((r) => ({
      id: r.id,
      researchCode: r.researchCode,
      source: r.source,
      verified: isVerified(r),
      title: r.title,
      abstractSnippet: snippet(r.abstract),
      students: r.students,
      supervisor: r.supervisor,
      program: r.program,
      institute: r.institute,
      instituteName: r.instituteName,
      coSupervisor: r.coSupervisor,
      year: r.year,
      hasPdf: r.hasPdf,
    })),
    facets: {
      program: withCounts(options.program, program),
      year: buckets.map((b, i) => ({ ...b, count: years[i] ?? 0 })),
      supervisor: withCounts(options.supervisor, supervisor),
      institute: withCounts(options.institute, institute),
      hasPdf,
    },
    didYouMean: fallback ? (rows[0]?.title ?? null) : null,
    popular,
  }
}
export type LibraryResult = Awaited<ReturnType<typeof searchLibrary>>

const SUGGESTIONS = 6

/** Up to six library titles matching what is typed so far. */
export async function suggestLibrary(deps: Deps, input: { q: string }) {
  const { q } = parseInput(librarySuggestQuery, input)
  const prefix = prefixQuery(q)
  return prefix ? librarySuggestions(deps.db, prefix, SUGGESTIONS) : []
}
export type LibraryItem = LibraryResult["results"][number]

/** Under `kmu_users`, any signed-in person with an active membership may download. */
export const canDownloadPdf = (rules: UniversityRules, viewer: Viewer | null) =>
  rules.pdfAccess === "public" ||
  (viewer !== null && viewer.memberships.length > 0)

type RecordRow = NonNullable<Awaited<ReturnType<typeof libraryRecord>>>

async function toRecord(
  deps: Deps,
  viewer: Viewer | null,
  row: RecordRow,
  authors: Array<string>
) {
  const r = row.research
  const person = (name: string | null, designation: string | null) =>
    name ? { name, designation } : null
  const [rules, related] = await Promise.all([
    getRules(deps.db),
    r.embedding ? relatedRecords(deps.db, r.id) : [],
  ])
  return {
    id: r.id,
    researchCode: r.researchCode,
    source: r.source,
    verified: isVerified(r),
    title: r.title,
    abstract: r.abstract,
    keywords: r.keywords,
    year: r.year,
    stage: r.stage,
    approvedAt: r.approvedAt,
    authors,
    /** Submitted research has a lead student; the others are co-authors. Archive records list names only. */
    leadAuthor: r.source === "submitted" ? (authors[0] ?? null) : null,
    supervisor: person(
      row.supervisorName ?? r.supervisorName,
      row.supervisorDesignation
    ),
    coSupervisor: person(
      row.coSupervisorName,
      row.coSupervisorDesignation ?? row.outsideCoSupervisorRole
    ),
    institute: {
      code: row.instituteCode,
      name: row.instituteName,
      city: row.instituteCity,
    },
    program: row.programName ?? r.programLabel,
    citation: formatCitation({
      authors,
      title: r.title,
      programCode: row.programCode,
      city: row.instituteCity,
      year: r.year,
    }),
    pdf: {
      available: r.pdfFileId !== null,
      canDownload: canDownloadPdf(rules, viewer),
      sizeBytes: row.pdfSizeBytes,
    },
    related,
  }
}
export type LibraryRecord = Awaited<ReturnType<typeof toRecord>>

const notFound = () =>
  new AppError("NOT_FOUND", "We could not find this thesis in the library.")

/** Submitted research by its Research ID, or by its id until it has one; members as authors, lead first. */
export async function researchRecord(
  deps: Deps,
  viewer: Viewer | null,
  code: string
): Promise<LibraryRecord> {
  const row = await libraryRecord(deps.db, { code })
  if (!row) throw notFound()
  const members = await joinedMembers(deps.db, [row.research.id])
  return toRecord(
    deps,
    viewer,
    row,
    members.map((m) => m.name)
  )
}

/** An archive record; authors come from the imported student names. */
export async function archiveRecord(
  deps: Deps,
  viewer: Viewer | null,
  id: string
): Promise<LibraryRecord> {
  const row = await libraryRecord(deps.db, { archiveId: id })
  if (!row) throw notFound()
  return toRecord(deps, viewer, row, splitNames(row.research.studentNames))
}
