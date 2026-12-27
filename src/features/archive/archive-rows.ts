import { archiveRow, hasAuthorNumber } from "@/domain/archive"
import type {
  ArchiveField,
  ArchiveSheetRow,
  NumberedArchiveRow,
} from "@/domain/archive"

export type SheetCells = {
  rows: Array<Array<string>>
  rowNumbers: Array<number>
}
/** Corrections typed on the check step, by spreadsheet row number and column. */
export type RowEdits = Record<number, Record<number, string>>

/** The sheet's cells with the corrections in place. */
export const applyEdits = (sheet: SheetCells, edits: RowEdits) =>
  sheet.rows.map((r, at) => {
    const own = edits[sheet.rowNumbers[at]!]
    return own ? Object.assign([...r], own) : r
  })

/**
 * Spreadsheet rows as field-to-text objects, following the column matching. Columns matched to the
 * same field (one per author) are joined with ";".
 */
export function sheetRows(
  sheet: SheetCells,
  mapping: Array<ArchiveField | null>,
  edits: RowEdits = {}
): Array<ArchiveSheetRow> {
  return applyEdits(sheet, edits).map((r, at) => {
    const out: ArchiveSheetRow = { row: sheet.rowNumbers[at]! }
    mapping.forEach((field, i) => {
      if (field)
        out[field] = [out[field], (r[i] ?? "").trim()]
          .filter(Boolean)
          .join("; ")
    })
    return out
  })
}

/**
 * Rows ready to send, each with its spreadsheet row number, and the row numbers left out: `invalid`
 * for a missing title or year, `noNumbers` for no CNIC or registration number of any author.
 */
export function batchRows(rows: Array<ArchiveSheetRow>): {
  rows: Array<NumberedArchiveRow>
  invalid: Array<number>
  noNumbers: Array<number>
} {
  const ok: Array<NumberedArchiveRow> = []
  const invalid: Array<number> = []
  const noNumbers: Array<number> = []
  for (const r of rows) {
    const parsed = archiveRow.safeParse(r)
    if (!parsed.success) invalid.push(r.row)
    else if (!hasAuthorNumber(parsed.data)) noNumbers.push(r.row)
    else ok.push({ ...parsed.data, row: r.row })
  }
  return { rows: ok, invalid, noNumbers }
}

/** Row numbers of the duplicate copies not kept. The first copy is kept unless `keep` picks another. */
export function droppedCopies(
  groups: Array<{ key: string; rows: Array<number> }>,
  keep: Record<string, number>
): Set<number> {
  return new Set(
    groups.flatMap((g) => {
      // A chosen copy that no longer has this title does not count.
      const kept = g.rows.includes(keep[g.key]!) ? keep[g.key] : g.rows[0]
      return g.rows.filter((r) => r !== kept)
    })
  )
}
