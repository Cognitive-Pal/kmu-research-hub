import { isValidCode } from "./text"

/** One institute from KMU's published list (docs/kmu-institutes.md). */
export type ListedInstitute = {
  name: string
  /** The short name as the website gives it; it may repeat or hold other characters. */
  shortName: string
  status: "constituent" | "affiliated"
  city: string
}

/** What to call an institute when the website gives no city. */
export const NO_CITY = "Not given"

const SECTIONS: Array<[heading: string, status: ListedInstitute["status"]]> = [
  ["## Constituent institutes", "constituent"],
  ["## Affiliated institutes: public", "affiliated"],
  ["## Affiliated institutes: private", "affiliated"],
]

/** Known slips in the website's data, corrected on the way in. */
const CITY_FIXES: Record<string, string> = { Swatg: "Swat" }

/**
 * The institutes in the three institute tables of docs/kmu-institutes.md. A name that repeats
 * gets its city appended, so every institute can be told apart by name.
 */
export function parseInstituteList(markdown: string): Array<ListedInstitute> {
  const rows: Array<ListedInstitute> = []
  let status: ListedInstitute["status"] | null = null
  for (const line of markdown.split("\n")) {
    if (line.startsWith("## "))
      status = SECTIONS.find(([h]) => line.startsWith(h))?.[1] ?? null
    if (!status || !/^\|\s*\d+\s*\|/.test(line)) continue
    const [, shortName = "", name = "", rawCity = ""] = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim())
    const city = rawCity === "–" || !rawCity ? NO_CITY : rawCity
    rows.push({ name, shortName, status, city: CITY_FIXES[city] ?? city })
  }

  const seen = new Map<string, number>()
  for (const r of rows) seen.set(r.name, (seen.get(r.name) ?? 0) + 1)
  return rows.map((r) =>
    (seen.get(r.name) ?? 0) > 1 &&
    r.city !== NO_CITY &&
    !r.name.includes(r.city)
      ? { ...r, name: `${r.name}, ${r.city}` }
      : r
  )
}

/** The short name as a Research Hub code (2 to 8 capital letters or digits), or null if too short. */
export function codeFromShortName(shortName: string): string | null {
  const clean = shortName.toUpperCase().replace(/[^A-Z0-9]/g, "")
  return clean.length >= 2 ? clean : null
}

/**
 * A unique, valid code for each institute, avoiding `taken`. The short name is used as it is
 * when it fits; otherwise it is cut short and numbered (GCN, GCN2, GCN3). KMU can change a
 * code until it locks.
 */
export function assignCodes(
  rows: Array<ListedInstitute>,
  taken: Iterable<string>
): Array<ListedInstitute & { code: string }> {
  const used = new Set(taken)
  return rows.map((r) => {
    const base = codeFromShortName(r.shortName) ?? "INST"
    let code = base.slice(0, 8)
    for (let n = 2; used.has(code) || !isValidCode(code); n++)
      code = base.slice(0, 8 - String(n).length) + n
    used.add(code)
    return { ...r, code }
  })
}
