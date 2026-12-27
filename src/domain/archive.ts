import { z } from "zod"
import { karachiYear } from "./dates"
import { normaliseTitle } from "./text"

export const ARCHIVE_FIELDS = [
  "title",
  "year",
  "studentNames",
  "studentCnics",
  "studentRegNos",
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

/** Headings about the row, not a field of it: "Institute status", "Program Level", "Father name". */
const NOT_A_FIELD = /\b(status|level|type|semester|father|guardian)\b/i
/** Checked in this order, so "Supervisor name" is the supervisor, not a student. */
const GUESSES: Array<[ArchiveField, RegExp]> = [
  // A column that also holds names stays a name column: numbers are taken out of it on import.
  [
    "supervisorCnics",
    /^(?!.*name).*(supervisor|guide|advisor).*(cnic|b-?form)/i,
  ],
  ["studentCnics", /^(?!.*name).*(cnic|b-?form)/i],
  ["supervisorName", /supervisor|guide|advisor/i],
  ["studentRegNos", /^(?!.*name).*\breg(istration|\b)/i],
  ["keywords", /key\s*words?/i],
  ["abstract", /abstract|summary/i],
  ["pdfFileName", /pdf|file/i],
  ["title", /title|topic|^\W*(thesis|research|project)\W*$/i],
  ["year", /year/i],
  ["institute", /institut|college|department/i],
  ["studentNames", /student|author|candidate|scholar|researcher|name/i],
  ["program", /program|degree|course|discipline/i],
]
/** Fields a file may spread over several columns, such as one column per author. */
const REPEATABLE: ReadonlySet<ArchiveField> = new Set([
  "studentNames",
  "studentCnics",
  "studentRegNos",
  "supervisorName",
  "supervisorCnics",
])
export const isRepeatable = (field: ArchiveField) => REPEATABLE.has(field)

/** The field a spreadsheet heading most likely holds. */
export function guessArchiveColumn(header: string): ArchiveField | null {
  if (NOT_A_FIELD.test(header)) return null
  return GUESSES.find(([, re]) => re.test(header))?.[0] ?? null
}

/**
 * One field per column; when two headings guess the same field, the first keeps it. Columns that
 * repeat one heading ("Author 1", "Author 2", "Co-author") all keep it. Without a Year column, the batch or
 * session gives the year.
 */
export function guessArchiveColumns(
  headers: Array<string>
): Array<ArchiveField | null> {
  const used = new Map<ArchiveField, string>()
  const mapping = headers.map((h) => {
    const field = guessArchiveColumn(h)
    if (!field) return null
    const heading = h
      .toLowerCase()
      .replace(/[^a-z]/g, "")
      .replace(/^co(?=author|student|supervisor)/, "")
    const first = used.get(field)
    if (first === undefined) used.set(field, heading)
    else if (!isRepeatable(field) || first !== heading) return null
    return field
  })
  if (!used.has("year")) {
    const batch = headers.findIndex(
      (h, i) => !mapping[i] && /batch|session/i.test(h)
    )
    if (batch >= 0) mapping[batch] = "year"
  }
  return mapping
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
const CNIC = /(?<!\d)(\d{5})[\s_-]*(\d{7})[\s_-]*(\d)(?!\d)/g
/** KMU registration numbers, "2021/KMU/IPMR/PO/13". The last number is sometimes missing. */
const REG_NO =
  /(?<!\d)((?:19|20)\d{2}(?:\s*\/\s*[a-z][a-z&]*)+)\s*(?:\/\s*(\d{1,4})?(?!\d))?/gi
const LABEL =
  /\b(?:cnic|b-?form|reg(?:istration)?)\b\.?\s*(?:(?:no|number)\b\.?)?\s*[:#]?/gi
/** What is left of a number typed wrong, such as a CNIC with 12 digits or Excel's 1.73E+12. */
const STRAY_NUMBER = /\d(?:[\d\s_-]{4,}\d|\.\d+e\+?\d+)/gi
const MAX_PEOPLE_NUMBERS = 60
/** What people type in a cell they have nothing for. */
const BLANK = /^(?:not (?:provided|available|known)|unknown|n\/?a|nil|none)$/i

/** A registration number as compared: "2020/kmu/IPMR/P&O/05" and "2020/KMU/IPMR/PO/5" are the same. */
export const regNoKey = (v: string) =>
  v
    .toUpperCase()
    .replace(/\s*&\s*/g, "")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.replace(/^0+(?=\d)/, ""))
    .join("/")

/**
 * Splits a cell of people into their names and numbers. The numbers link a thesis to accounts;
 * only the names are public, so everything that looks like a number is taken out of them.
 */
export function splitPeople(cell: string) {
  const cnics = new Set<string>()
  const regNos = new Set<string>()
  let badCnic = false
  let badRegNo = false
  const names = cell
    .replace(CNIC, (_, a: string, b: string, c: string) => {
      cnics.add(a + b + c)
      return " "
    })
    .replace(REG_NO, (_, start: string, last: string | undefined) => {
      if (last) regNos.add(regNoKey(`${start}/${last}`))
      else badRegNo = true
      return " "
    })
    .replace(STRAY_NUMBER, () => {
      badCnic = true
      return " "
    })
    .replace(LABEL, " ")
    .split(";")
    .map((part) =>
      part
        .replace(/\s+/g, " ")
        .replace(/(?:\s*,)+\s*/g, ", ")
        .replace(/^[\s,./:-]*(?:\d+[.)]\s*)?|[\s,./:-]+$/g, "")
    )
    .filter((part) => part && !BLANK.test(part))
    .join("; ")
  return { names, cnics: [...cnics], regNos: [...regNos], badCnic, badRegNo }
}

/** True when a CNIC cell holds something that is not a full CNIC, such as Excel's 1.73E+12. */
export const hasUnreadableCnic = (cell: string | undefined) => {
  const { names, badCnic } = splitPeople(cell ?? "")
  return badCnic || /[^\s,;]/.test(names)
}

const splitRegNos = (cell: string) => [
  ...new Set(
    cell
      .split(/[;,\n]/)
      .filter((v) => /\d/.test(v))
      .map((v) => regNoKey(v.replace(LABEL, " ")))
  ),
]

/** The year in a cell. A batch such as "2021 - 2025" or "2021-25" counts as its last year. */
export function readYear(cell: string): number {
  const short = /^\s*((?:19|20)\d{2})\s*[-–/]\s*(\d{2})\s*$/.exec(cell)
  if (short) return Number(short[1]!.slice(0, 2) + short[2]!)
  const years = cell.match(/(?<!\d)(?:19|20)\d{2}(?!\d)/g)
  return Number(years?.at(-1) ?? (cell.trim() || NaN))
}

const cnicList = z.preprocess(
  (v) => (typeof v === "string" ? splitPeople(v).cnics : (v ?? [])),
  z.array(z.string().regex(/^\d{13}$/)).max(MAX_PEOPLE_NUMBERS)
)
const regNoList = z.preprocess(
  (v) => (typeof v === "string" ? splitRegNos(v) : (v ?? [])),
  z.array(z.string().min(1).max(60)).max(MAX_PEOPLE_NUMBERS)
)

const yearInRange = (y: number) =>
  Number.isInteger(y) && y >= MIN_YEAR && y <= karachiYear(new Date())

export const archiveRow = z.object({
  title: z.string().trim().min(5).max(400),
  year: z.preprocess(
    (v) => (typeof v === "string" ? readYear(v) : v),
    z.number().refine(yearInRange, `Use a year from ${MIN_YEAR} to this year.`)
  ),
  studentNames: optionalText(2000),
  studentCnics: cnicList,
  studentRegNos: regNoList,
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

/** A thesis is imported only when a CNIC or registration number links it to at least one author. */
export function hasAuthorNumber(
  r: Pick<ArchiveRow, "studentNames" | "studentCnics" | "studentRegNos">
): boolean {
  const { cnics, regNos } = splitPeople(r.studentNames ?? "")
  return [r.studentCnics, r.studentRegNos, cnics, regNos].some((l) => l.length)
}

/** A row sent to the server, with its spreadsheet row number for the skipped list. */
export const numberedArchiveRow = archiveRow.extend({
  row: z.number().int().min(FIRST_DATA_ROW),
})
export type NumberedArchiveRow = z.output<typeof numberedArchiveRow>
export type ArchiveCells = Partial<Record<ArchiveField, string>>
/** A row as read from the sheet: every matched cell as text, with its spreadsheet row number. */
export type ArchiveSheetRow = ArchiveCells & { row: number }

type ProgramRef = { id: string; code: string | null; name: string }
/** Letters and digits only, so "IPM&R" is IPMR and "BSP&O" is "BS P&O". */
export const fold = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")

/** The institute program a written program names, by code or name (case, spaces and punctuation ignored). */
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
export function duplicateTitles(
  rows: Array<Pick<ArchiveSheetRow, "row" | "title">>
) {
  const byTitle = new Map<
    string,
    { key: string; title: string; rows: Array<number> }
  >()
  rows.forEach((r) => {
    const title = r.title?.trim()
    if (!title) return
    const key = normaliseTitle(title)
    const group = byTitle.get(key) ?? { key, title, rows: [] }
    group.rows.push(r.row)
    byTitle.set(key, group)
  })
  return [...byTitle.values()].filter((g) => g.rows.length > 1)
}

/** "nadia sample. Rabia": two names typed with a full stop between them, but not "Prof. Rabia". */
export const JOINED_NAMES = /(?!prof|engr)\b\p{L}{4,}\.\s+\p{L}/iu

const PEOPLE = ["studentNames", "studentCnics", "studentRegNos"] as const

/** What the import needs but no heading gives, in words. */
export function missingColumns(mapping: Array<ArchiveField | null>) {
  return [
    !mapping.includes("title") && "the title",
    !mapping.includes("year") && "the year or batch",
    !PEOPLE.some((f) => mapping.includes(f)) && "the authors",
  ].filter((x) => x !== false)
}
