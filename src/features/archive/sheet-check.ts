import {
  JOINED_NAMES,
  archiveRow,
  duplicateTitles,
  fold,
  hasAuthorNumber,
  hasUnreadableCnic,
  namesOtherInstitute,
  splitPeople,
} from "@/domain/archive"
import { applyEdits, droppedCopies, sheetRows } from "./archive-rows"
import type { ArchiveField, NumberedArchiveRow } from "@/domain/archive"
import type { RowEdits, SheetCells } from "./archive-rows"

export type CellProblem = {
  /** One or two sentences, shown when the cell is selected. */
  text: string
  /** True when it keeps the row out of the import. */
  out: boolean
  /** The other cell the problem is about. */
  go?: { row: number; col: number }
  /** Set on a repeated title that is left out: choosing this row keeps it instead. */
  copyKey?: string
}
export type CheckedRow = {
  /** Its number in the spreadsheet. */
  row: number
  cells: Array<string>
  state: "ok" | "check" | "out"
  /** By column. */
  problems: Record<number, CellProblem>
}

/** Columns that can hold an author's number, the best one to type it in first. */
const NUMBER_COLUMNS = [
  "studentCnics",
  "studentRegNos",
  "studentNames",
] as const

const BAD_CNIC = "This CNIC does not have 13 digits"
const HALF_REG_NO = "The registration number has no last part"

function fieldProblem(field: ArchiveField, cell: string) {
  const blank = !cell.trim()
  const what =
    field === "year"
      ? blank
        ? "No year here"
        : "This is not a year from 1990 to this year"
      : field !== "title"
        ? "This is too long"
        : blank
          ? "The title is missing"
          : cell.trim().length < 5
            ? "This title is too short"
            : "This title is too long"
  return `${what}, so this row is left out.`
}

/** Every row with its problems by cell, and the rows to send. */
export function checkSheet(
  sheet: SheetCells,
  mapping: Array<ArchiveField | null>,
  {
    institute,
    keep = {},
    edits = {},
  }: {
    institute: { code: string; name: string }
    /** The copy to import of each repeated title, by normalised title. */
    keep?: Record<string, number>
    edits?: RowEdits
  }
): {
  checked: Array<CheckedRow>
  rows: Array<NumberedArchiveRow>
  dropped: Array<number>
} {
  const cells = applyEdits(sheet, edits)
  const ready: Array<NumberedArchiveRow> = []

  const checked = sheetRows(sheet, mapping, edits).map((r, at) => {
    const own = cells[at]!
    const problems: CheckedRow["problems"] = {}
    /** The first author cell with a number typed wrong. */
    let wrong: { col: number; what: string } | undefined
    const columnOf = (field: ArchiveField) => mapping.indexOf(field)

    mapping.forEach((field, col) => {
      const cell = own[col] ?? ""
      const student = field === "studentNames" || field === "studentCnics"
      const names = field === "studentNames" || field === "supervisorName"
      const cnics = field === "studentCnics" || field === "supervisorCnics"
      const p = splitPeople(cell)
      if (names ? p.badCnic : cnics && hasUnreadableCnic(cell)) {
        problems[col] = {
          text: `${BAD_CNIC}. The thesis is not linked by it.`,
          out: false,
        }
        if (student) wrong ??= { col, what: BAD_CNIC }
      } else if (field === "studentNames" && p.badRegNo) {
        // Only a problem when no author has another number: theses are matched to students by CNIC.
        wrong ??= { col, what: HALF_REG_NO }
      }
      if (field === "studentNames" && JOINED_NAMES.test(p.names))
        problems[col] ??= {
          text: "This may be two people. Put ; between their names.",
          out: false,
        }
    })
    const noNames =
      r.studentNames !== undefined && !splitPeople(r.studentNames).names
    if (noNames)
      problems[columnOf("studentNames")] ??= {
        text: "There is no author here. Check that the names are not typed in the title.",
        out: false,
      }

    const parsed = archiveRow.safeParse(r)
    if (!parsed.success)
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as ArchiveField
        problems[columnOf(field)] = {
          text: fieldProblem(field, r[field] ?? ""),
          out: true,
        }
      }
    if (
      !hasAuthorNumber({
        studentNames: r.studentNames,
        studentCnics: splitPeople(r.studentCnics ?? "").cnics,
        studentRegNos: /\d/.test(r.studentRegNos ?? "") ? ["any"] : [],
      })
    ) {
      // A number typed wrong is the thing to correct; without one, a number has to be added.
      if (wrong)
        problems[wrong.col] = {
          text: `${wrong.what} and no author has another number, so this row is left out.`,
          out: true,
        }
      else
        problems[
          columnOf(
            NUMBER_COLUMNS.find((f) => mapping.includes(f)) ?? "studentNames"
          )
        ] = {
          text: noNames
            ? "There is no author, so this row is left out. Check that the names are not typed in the title."
            : "No author has a CNIC or registration number, so this row is left out. Add one for any author.",
          out: true,
        }
    } else {
      if (
        !splitPeople([r.studentNames, r.studentCnics].join("; ")).cnics.length
      )
        problems[
          columnOf(
            NUMBER_COLUMNS.find((f) => mapping.includes(f)) ?? "studentNames"
          )
        ] ??= {
          text: "No author has a CNIC, so no student will see this thesis on their dashboard. It is still imported.",
          out: false,
        }
      if (parsed.success) ready.push({ ...parsed.data, row: r.row })
    }
    if (namesOtherInstitute(r.institute, institute))
      problems[columnOf("institute")] = {
        text: "This names another institute, so this row is left out.",
        out: true,
      }

    return { row: r.row, cells: own, state: "ok" as const, problems }
  })

  const byRow = new Map(checked.map((c) => [c.row, c]))
  markSharedCnics(
    ready.map((r) => byRow.get(r.row)!),
    mapping
  )

  const groups = duplicateTitles(ready)
  const dropped = droppedCopies(groups, keep)
  for (const g of groups) {
    const kept = g.rows.find((r) => !dropped.has(r))!
    const col = mapping.indexOf("title")
    for (const r of g.rows)
      if (r !== kept)
        byRow.get(r)!.problems[col] = {
          text: `Row ${kept} has the same title, so this row is left out.`,
          out: true,
          go: { row: kept, col },
          copyKey: g.key,
        }
  }

  return {
    checked: checked.map((c) => {
      const all = Object.values(c.problems)
      const state = all.some((p) => p.out) ? "out" : all.length ? "check" : "ok"
      return { ...c, state }
    }),
    rows: ready.filter((r) => !dropped.has(r.row)),
    dropped: [...dropped],
  }
}

/**
 * Marks CNICs the file gives to two different people: one is a typing mistake, and the thesis would
 * show to the wrong student. A shared registration number is fine, because nothing is matched by it.
 */
function markSharedCnics(
  rows: Array<Pick<CheckedRow, "row" | "cells" | "problems">>,
  mapping: Array<ArchiveField | null>
) {
  type Holder = { row: (typeof rows)[number]; col: number; name: string }
  const seen = new Map<string, Array<Holder>>()
  for (const row of rows)
    mapping.forEach((field, col) => {
      if (field !== "studentNames") return
      for (const author of (row.cells[col] ?? "").split(";")) {
        const { names, cnics } = splitPeople(author)
        if (cnics.length !== 1 || !names) continue
        const holders = seen.get(cnics[0]!) ?? []
        holders.push({ row, col, name: names })
        seen.set(cnics[0]!, holders)
      }
    })
  for (const holders of seen.values())
    for (const h of holders) {
      const other = holders.find((o) => fold(h.name) !== fold(o.name))
      if (other)
        h.row.problems[h.col] ??= {
          text: `${other.name} in ${other.row === h.row ? "this row" : `row ${other.row.row}`} has the same CNIC. Check that both are right.`,
          out: false,
          go: { row: other.row.row, col: other.col },
        }
    }
}
