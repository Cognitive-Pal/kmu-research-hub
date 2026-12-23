import { isValidCode } from "./text"

/** A BS program an institute lists on the KMU website. */
export type ListedProgram = {
  name: string
  code: string
  level: "undergraduate"
}

/** One institute from KMU's published list (docs/kmu-institutes.md). */
export type ListedInstitute = {
  name: string
  /** The short name as the website gives it; it may repeat or hold other characters. */
  shortName: string
  status: "constituent" | "affiliated"
  city: string
  programs: Array<ListedProgram>
}

/** What to call an institute when the website gives no city. */
export const NO_CITY = "Not given"

const SECTIONS: Array<[heading: string, status: ListedInstitute["status"]]> = [
  ["## Constituent institutes", "constituent"],
  ["## Affiliated institutes: public", "affiliated"],
  ["## Affiliated institutes: private", "affiliated"],
]
const CATALOGUE = "### BS programs and how many institutes offer them"
const OFFERS = [
  "### Constituent institutes with BS programs",
  "### Affiliated institutes with BS programs",
]

/** Research Hub codes for the website's BS program short names (they appear in Research IDs). */
export const PROGRAM_CODES: Record<string, string> = {
  BSN: "BSN",
  "BSN (Post-RN)": "BSNPRN",
  "BS Radiology": "BSRAD",
  "BS MLT": "BSMLT",
  "BS Anaesthesia": "BSANES",
  "BS Dental": "BSDT",
  "BS Surgical": "BSSURG",
  "BS Health": "BSHT",
  "BS Cardiology": "BSCARD",
  "BS Emergency Care": "BSECT",
  "BS P&O": "BSPO",
  "BS SLP": "BSSLP",
  "BS ICU": "BSICU",
  "BS OT": "BSOT",
  "BS Audiology": "BSAUD",
  "BS Cardiac Perfusion": "BSCPT",
  "BS Dental Hygiene": "BSDH",
  "BS Endoscopy": "BSENDO",
  "BS Human Nutrition & Dietetics": "BSHND",
  "BS Neurophysiology": "BSNPT",
  "BS Optometry": "BSOPT",
  "BS Public Health": "BSPH",
  "BS RT & IC": "BSRTIC",
  "BS Renal Dialysis": "BSRDT",
}

/** Known slips in the website's data, corrected on the way in. */
const CITY_FIXES: Record<string, string> = { Swatg: "Swat" }

/** The cells of a numbered table row, or null for any other line. */
const cells = (line: string) =>
  /^\|\s*\d+\s*\|/.test(line)
    ? line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim())
    : null

/** Full name by short name, from the table of BS programs. */
function readCatalogue(lines: Array<string>) {
  const names = new Map<string, string>()
  let inTable = false
  for (const line of lines) {
    if (line.startsWith("#")) inTable = line.startsWith(CATALOGUE)
    const row = line.split("|").map((c) => c.trim())
    if (inTable && row.length === 5 && row[2] && !/^[-:]+$/.test(row[2]))
      names.set(row[2], row[1]!)
  }
  return names
}

/**
 * How the programs tables and the institute tables are matched: they spell names differently
 * (with or without the comma before the city, straight or curly apostrophes, letter case).
 */
const matchKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "")

/** The programs of each institute, by the match key of the name the programs tables give it. */
function readOffers(lines: Array<string>) {
  const catalogue = readCatalogue(lines)
  const offers = new Map<string, Array<ListedProgram>>()
  let inTable = false
  for (const line of lines) {
    if (line.startsWith("#")) inTable = OFFERS.some((h) => line.startsWith(h))
    const row = inTable ? cells(line) : null
    if (!row) continue
    const [, institute = "", list = ""] = row
    offers.set(
      matchKey(institute),
      list.split(/,\s*/).map((entry) => {
        const short = entry.replace(/\s*\(\d+\)$/, "")
        const code = PROGRAM_CODES[short]
        const name = catalogue.get(short)
        if (!code || !name) throw new Error(`Unknown BS program: ${short}`)
        return { name, code, level: "undergraduate" as const }
      })
    )
  }
  return offers
}

/**
 * An institute's programs: the programs row named "Name City", or just "Name". When the
 * institute table gives no city, a programs row that starts with the name and is the only one
 * to do so (the programs tables add the city).
 */
function programsOf(
  offers: Map<string, Array<ListedProgram>>,
  name: string,
  rawCity: string
): Array<ListedProgram> {
  const key = matchKey(name)
  const exact = offers.get(key + matchKey(rawCity)) ?? offers.get(key)
  if (exact || (rawCity !== "–" && rawCity)) return exact ?? []
  const starts = [...offers.keys()].filter((k) => k.startsWith(key))
  return starts.length === 1 ? offers.get(starts[0]!)! : []
}

/**
 * The institutes in the three institute tables of docs/kmu-institutes.md, each with the BS
 * programs the website lists for it. A name that repeats gets its city appended, so every
 * institute can be told apart by name.
 */
export function parseInstituteList(markdown: string): Array<ListedInstitute> {
  const lines = markdown.split("\n")
  const offers = readOffers(lines)
  const rows: Array<ListedInstitute> = []
  let status: ListedInstitute["status"] | null = null
  for (const line of lines) {
    if (line.startsWith("## "))
      status = SECTIONS.find(([h]) => line.startsWith(h))?.[1] ?? null
    const row = status ? cells(line) : null
    if (!status || !row) continue
    const [, shortName = "", name = "", rawCity = ""] = row
    const city = rawCity === "–" || !rawCity ? NO_CITY : rawCity
    const programs = programsOf(offers, name, rawCity)
    rows.push({
      name,
      shortName,
      status,
      city: CITY_FIXES[city] ?? city,
      programs,
    })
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
export function assignCodes<T extends Pick<ListedInstitute, "shortName">>(
  rows: Array<T>,
  taken: Iterable<string>
): Array<T & { code: string }> {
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
