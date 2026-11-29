/** Reads the first sheet of a CSV or Excel file. SheetJS loads only when a file is chosen. */
export async function readSpreadsheet(
  file: File
): Promise<{ headers: Array<string>; rows: Array<Array<string>> }> {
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
  const [headers = [], ...rows] = all
  return {
    headers: headers.map(String),
    rows: rows
      .filter((r) => r.some((c) => String(c).trim()))
      .map((r) => r.map(String)),
  }
}
