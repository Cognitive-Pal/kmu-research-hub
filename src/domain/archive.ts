import { z } from "zod"
import { karachiYear } from "./dates"
import { normaliseTitle } from "./text"

export const ARCHIVE_FIELDS = [
  "title",
  "year",
  "studentNames",
  "studentCnics",
  "supervisorName",
  "supervisorCnics",
  "program",
  "institute",
  "keywords",
  "abstract",
  "pdfFileName",
] as const
export type ArchiveField = (typeof ARCHIVE_FIELDS)[number]

export const MAX_ARCHIVE_ROWS = 5000
export const ARCHIVE_BATCH_SIZE = 200
export const FIRST_DATA_ROW = 2
export const UNDO_HOURS = 24
const MIN_YEAR = 1990
const MAX_KEYWORDS = 10

/** Checked in this order, so "Supervisor name" is the supervisor, not a student. */
const GUESSES: Array<[ArchiveField, RegExp]> = [
  // A column that also holds names stays a name column: CNICs are taken out of it on import.
  [
    "supervisorCnics",
    /^(?!.*name).*(supervisor|guide|advisor).*(cnic|b-?form)/i,
  ],
  ["studentCnics", /^(?!.*name).*(cnic|b-?form)/i],
  ["supervisorName", /supervisor|guide|advisor/i],
  ["keywords", /key\s*words?/i],
  ["abstract", /abstract|summary/i],
  ["pdfFileName", /pdf|file/i],
  ["title", /title|topic/i],
  ["year", /year/i],
  ["studentNames", /student|author|candidate|scholar|name/i],
  ["program", /program|degree|course|discipline/i],
  ["institute", /institut|college|department/i],
]
const SESSION_HINT = "If this column holds the year, match it to Year by hand."

/** The field a spreadsheet heading most likely holds, with a hint when a person must decide. */
export function guessArchiveColumn(header: string): {
  field: ArchiveField | null
  hint?: string
} {
  const hit = GUESSES.find(([, re]) => re.test(header))
  if (hit) return { field: hit[0] }
  return /session|batch/i.test(header)
    ? { field: null, hint: SESSION_HINT }
    : { field: null }
}

/** One field per column; when two headings guess the same field, the first keeps it. */
export function guessArchiveColumns(
  headers: Array<string>
): Array<ArchiveField | null> {
  const used = new Set<ArchiveField>()
  return headers.map((h) => {
    const { field } = guessArchiveColumn(h)
    if (!field || used.has(field)) return null
    used.add(field)
    return field
  })
}

const blankToUndefined = (v: unknown) =>
  typeof v === "string" && !v.trim() ? undefined : v
const optionalText = (max: number) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional())

export const splitKeywords = (v: string) =>
  v
    .split(/[;,]/)
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, MAX_KEYWORDS)

/** 13 digits in the usual 5-7-1 groups, whatever separates them, with a "CNIC:" in front or not. */
const CNIC =
  /(?:cnic\s*[:#]?\s*)?(?<!\d)(\d{5})[\s_-]*(\d{7})[\s_-]*(\d)(?!\d)/gi
const MAX_CNICS = 60

/** Takes every CNIC out of a cell, so a number typed next to a name never reaches the public library. */
export function splitCnics(cell: string): {
  text: string
  cnics: Array<string>
} {
  const cnics = new Set<string>()
  const text = cell
    .replace(CNIC, (_, a: string, b: string, c: string) => {
      cnics.add(a + b + c)
      return ""
    })
    .replace(/\s*[,;]\s*(?=[,;]|$)/g, "")
    .replace(/\s+(?=[,;])/g, "")
    .trim()
  return { text, cnics: [...cnics] }
}

/** True when a CNIC cell holds something that is not a full CNIC, such as Excel's 1.73E+12. */
const hasUnreadableCnic = (cell: string | undefined) =>
  /[^\s,;]/.test(splitCnics(cell ?? "").text)

const cnicList = z.preprocess(
  (v) => (typeof v === "string" ? splitCnics(v).cnics : (v ?? [])),
  z.array(z.string().regex(/^\d{13}$/)).max(MAX_CNICS)
)

const yearInRange = (y: number) =>
  Number.isInteger(y) && y >= MIN_YEAR && y <= karachiYear(new Date())

export const archiveRow = z.object({
  title: z.string().trim().min(5).max(400),
  year: z.coerce
    .number()
    .refine(yearInRange, `Use a year from ${MIN_YEAR} to this year.`),
  studentNames: optionalText(2000),
  studentCnics: cnicList,
  supervisorName: optionalText(400),
  supervisorCnics: cnicList,
  program: optionalText(120),
  institute: optionalText(200),
  keywords: z.preprocess(
    (v) => (typeof v === "string" ? splitKeywords(v) : (v ?? [])),
    z.array(z.string().max(80)).max(MAX_KEYWORDS)
  ),
  abstract: optionalText(5000),
  pdfFileName: optionalText(255),
})
export type ArchiveRow = z.output<typeof archiveRow>

/** A row sent to the server, with its spreadsheet row number for the skipped list. */
export const numberedArchiveRow = archiveRow.extend({
  row: z.number().int().min(FIRST_DATA_ROW),
})
export type NumberedArchiveRow = z.output<typeof numberedArchiveRow>
/** A row as read from the sheet: every matched cell as text. */
export type ArchiveSheetRow = Partial<Record<ArchiveField, string>>

type ProgramRef = { id: string; code: string | null; name: string }
const fold = (s: string) => s.trim().toLowerCase()

/** The institute program a written program names, by code or name (case ignored). */
export function matchProgram(
  label: string,
  programs: Array<ProgramRef>
): string | null {
  const l = fold(label)
  return (
    programs.find((p) => (p.code && fold(p.code) === l) || fold(p.name) === l)
      ?.id ?? null
  )
}

type InstituteRef = { code: string; name: string }

/**
 * True when an Institute cell names an institute other than the importing one. Blank cells, the
 * code and the name all count as this institute; anything after a comma ("IPMR, Peshawar") is ignored.
 */
export function namesOtherInstitute(
  label: string | undefined,
  institute: InstituteRef
): boolean {
  const l = fold((label ?? "").split(",")[0]!)
  return l !== "" && l !== fold(institute.code) && l !== fold(institute.name)
}

/** Titles that appear more than once in the file, by normalised title, with their spreadsheet rows. */
export function duplicateTitles(rows: Array<ArchiveSheetRow>) {
  const byTitle = new Map<
    string,
    { key: string; title: string; rows: Array<number> }
  >()
  rows.forEach((r, i) => {
    const title = r.title?.trim()
    if (!title) return
    const key = normaliseTitle(title)
    const group = byTitle.get(key) ?? { key, title, rows: [] }
    group.rows.push(i + FIRST_DATA_ROW)
    byTitle.set(key, group)
  })
  return [...byTitle.values()].filter((g) => g.rows.length > 1)
}

/** File-level problems, by spreadsheet row (the heading is row 1). */
export function fileChecks(
  rows: Array<ArchiveSheetRow>,
  ctx: { programs: Array<ProgramRef>; institute: InstituteRef }
) {
  const missingYear: Array<number> = []
  const badYear: Array<number> = []
  const badCnic: Array<number> = []
  const otherInstitute: Array<number> = []
  const unknown = new Map<string, string>()

  rows.forEach((r, i) => {
    const rowNo = i + FIRST_DATA_ROW
    const year = r.year?.trim()
    if (!year) missingYear.push(rowNo)
    else if (!yearInRange(Number(year))) badYear.push(rowNo)

    if ([r.studentCnics, r.supervisorCnics].some(hasUnreadableCnic))
      badCnic.push(rowNo)

    const program = r.program?.trim()
    if (
      program &&
      !matchProgram(program, ctx.programs) &&
      !unknown.has(fold(program))
    )
      unknown.set(fold(program), program)

    if (namesOtherInstitute(r.institute, ctx.institute))
      otherInstitute.push(rowNo)
  })

  return {
    missingYear,
    badYear,
    badCnic,
    duplicateTitles: duplicateTitles(rows),
    unknownPrograms: [...unknown.values()],
    otherInstitute,
  }
}
export type FileChecks = ReturnType<typeof fileChecks>
