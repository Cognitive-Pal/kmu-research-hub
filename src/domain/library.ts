import { z } from "zod"

export const PAGE_SIZE = 20
export const LIBRARY_SORTS = ["relevance", "newest", "oldest", "title"] as const
export type LibrarySort = (typeof LIBRARY_SORTS)[number]

/**
 * The library's URL search params. `program` holds program codes (or an archive's program
 * label), `institute` institute codes, `supervisor` display names and `year` bucket values
 * from `yearBuckets` ("2024" or "2015-2020").
 */
export const libraryQuery = z.object({
  q: z
    .string()
    .max(200)
    .transform((s) => s.trim() || undefined)
    .optional(),
  program: z.array(z.string().max(120)).max(20).optional(),
  year: z.array(z.string().max(9)).max(20).optional(),
  supervisor: z.array(z.string().max(120)).max(20).optional(),
  institute: z.array(z.string().max(20)).max(20).optional(),
  hasPdf: z.boolean().optional(),
  sort: z.enum(LIBRARY_SORTS).optional(),
  page: z.number().int().min(1).max(500).optional(),
})
export type LibraryQuery = z.input<typeof libraryQuery>

/** What the search box sends while someone types. */
export const librarySuggestQuery = z.object({ q: z.string().max(200) })

const FIRST_YEAR = 1990

/** The year facet: each of the last six years, then "2015 to {y-6}" and "Before 2015". */
export function yearBuckets(currentYear: number) {
  const recent = Array.from({ length: 6 }, (_, i) => {
    const y = String(currentYear - i)
    return { value: y, label: y }
  })
  return [
    ...recent,
    {
      value: `2015-${currentYear - 6}`,
      label: `2015 to ${currentYear - 6}`,
    },
    { value: `${FIRST_YEAR}-2014`, label: "Before 2015" },
  ]
}

/** Parses year facet values into inclusive ranges; values that are not years are dropped. */
export function yearRanges(values: Array<string>) {
  return values.flatMap((v) => {
    const m = /^(\d{4})(?:-(\d{4}))?$/.exec(v)
    if (!m) return []
    const from = Number(m[1])
    return [{ from, to: m[2] ? Number(m[2]) : from }]
  })
}

/** "Hira Shah" becomes "Shah H"; "Muhammad Ali Khan" becomes "Khan MA". */
function citedName(name: string) {
  const parts = name.trim().split(/\s+/)
  const last = parts.pop() ?? ""
  const initials = parts.map((p) => p[0]?.toUpperCase()).join("")
  return initials ? `${last} ${initials}` : last
}

/** A Vancouver-style thesis reference, as on the record page's "Cite this thesis". */
export function formatCitation(c: {
  authors: Array<string>
  title: string
  programCode: string | null
  city: string
  year: number | null
}): string {
  const authors = c.authors.map(citedName).join(", ")
  const title = c.title.trim().replace(/\.+$/, "")
  const kind = c.programCode ? `${c.programCode} thesis` : "thesis"
  const year = c.year ? `; ${c.year}` : ""
  return `${authors ? `${authors}. ` : ""}${title} [${kind}]. ${c.city}: Khyber Medical University${year}.`
}

/** Archive rows keep student names as typed in the spreadsheet. */
export function splitNames(names: string | null): Array<string> {
  return (names ?? "")
    .split(/[;,]|\sand\s/i)
    .map((n) => n.trim())
    .filter(Boolean)
}

/** `{Research ID or KMU-archive}-{slug of the title, at most 60 characters}.pdf` */
export function pdfFileName(researchCode: string | null, title: string) {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "")
  return `${researchCode ?? "KMU-archive"}-${slug}.pdf`
}

/** Page buttons: first, last, and the pages next to the current one, with gaps as "…". */
export function pageList(current: number, last: number): Array<number | "…"> {
  const keep = new Set([1, last, current - 1, current, current + 1])
  const out: Array<number | "…"> = []
  for (let p = 1; p <= last; p++) {
    if (!keep.has(p)) continue
    const prev = out[out.length - 1]
    if (typeof prev === "number" && p - prev > 1) out.push("…")
    out.push(p)
  }
  return out
}

const PREFIX_WORDS = 8

/**
 * A `to_tsquery` string that treats the last word as a prefix, so "physio" finds
 * "physiotherapy" while the person is still typing. Only letters and digits survive,
 * so no tsquery operator from the input reaches Postgres.
 */
export function prefixQuery(q: string): string | null {
  const words = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).slice(
    0,
    PREFIX_WORDS
  )
  return words.length ? `${words.join(" & ")}:*` : null
}
