import { FIRST_DATA_ROW, archiveRow } from "@/domain/archive"
import type {
  ArchiveField,
  ArchiveSheetRow,
  NumberedArchiveRow,
} from "@/domain/archive"

/** Spreadsheet rows as field-to-text objects, following the column matching. */
export function sheetRows(
  rows: Array<Array<string>>,
  mapping: Array<ArchiveField | null>
): Array<ArchiveSheetRow> {
  return rows.map((r) => {
    const out: ArchiveSheetRow = {}
    mapping.forEach((field, i) => {
      if (field) out[field] = (r[i] ?? "").trim()
    })
    return out
  })
}

/** Rows ready to send, each with its spreadsheet row number, and the row numbers that cannot be imported. */
export function batchRows(rows: Array<ArchiveSheetRow>): {
  rows: Array<NumberedArchiveRow>
  invalid: Array<number>
} {
  const ok: Array<NumberedArchiveRow> = []
  const invalid: Array<number> = []
  rows.forEach((r, i) => {
    const row = i + FIRST_DATA_ROW
    const parsed = archiveRow.safeParse(r)
    if (parsed.success) ok.push({ ...parsed.data, row })
    else invalid.push(row)
  })
  return { rows: ok, invalid }
}

/** Row numbers of the duplicate copies not kept. The first copy is kept unless `keep` picks another. */
export function droppedCopies(
  groups: Array<{ key: string; rows: Array<number> }>,
  keep: Record<string, number>
): Set<number> {
  return new Set(
    groups.flatMap((g) => {
      const kept = keep[g.key] ?? g.rows[0]
      return g.rows.filter((r) => r !== kept)
    })
  )
}
