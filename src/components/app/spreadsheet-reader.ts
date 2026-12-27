/** Reads the first sheet of a CSV or Excel file. `rowNumbers` are the rows' numbers in the spreadsheet, as blank rows are left out. SheetJS loads only when a file is chosen. */
export async function readSpreadsheet(file: File): Promise<{
  headers: Array<string>
  rows: Array<Array<string>>
  rowNumbers: Array<number>
  /** 0 when the sheet starts at column A. */
  firstColumn: number
}> {
  const XLSX = await import("xlsx")
  const wb = XLSX.read(await file.arrayBuffer(), {
    type: "array",
    cellDates: false,
  })
  const sheet = wb.Sheets[wb.SheetNames[0]!]!
  const all = XLSX.utils.sheet_to_json<Array<string>>(sheet, {
    header: 1,
    raw: false,
    defval: "",
  })
  const start = XLSX.utils.decode_range(sheet["!ref"] ?? "A1").s
  const firstRow = start.r + 1
  const [headers = [], ...rest] = all
  const rows = rest
    .map((r, i) => ({ cells: r.map(String), number: firstRow + 1 + i }))
    .filter((r) => r.cells.some((c) => c.trim()))
  return {
    headers: headers.map(String),
    rows: rows.map((r) => r.cells),
    rowNumbers: rows.map((r) => r.number),
    firstColumn: start.c,
  }
}
