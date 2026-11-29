import { splitExpertise } from "@/domain/staff"
import type { ImportInput } from "@/domain/staff"

export const FACULTY_FIELDS = [
  { key: "fullName", label: "Full name", required: true, match: /name/i },
  { key: "email", label: "Email", required: true, match: /e-?mail/i },
  {
    key: "designation",
    label: "Designation",
    required: true,
    match: /designation|rank|post|position/i,
  },
  {
    key: "mobile",
    label: "Mobile",
    required: false,
    match: /mobile|phone|cell/i,
  },
  {
    key: "expertise",
    label: "Expertise",
    required: false,
    match: /expertise|area|speciali|interest/i,
  },
] as const
export type FacultyField = (typeof FACULTY_FIELDS)[number]["key"]
export const SKIP = "Skip this column"

/** Column index to field, or null when the column is skipped. First match wins; each field once. */
export function matchColumns(
  headers: Array<string>
): Array<FacultyField | null> {
  const used = new Set<FacultyField>()
  return headers.map((h) => {
    const f = FACULTY_FIELDS.find((x) => !used.has(x.key) && x.match.test(h))
    if (!f) return null
    used.add(f.key)
    return f.key
  })
}

export const missingFields = (mapping: Array<FacultyField | null>) =>
  FACULTY_FIELDS.filter((f) => f.required && !mapping.includes(f.key)).map(
    (f) => f.label
  )

export function facultyRows(
  rows: Array<Array<string>>,
  mapping: Array<FacultyField | null>
): ImportInput["rows"] {
  const cell = (r: Array<string>, key: FacultyField) => {
    const i = mapping.indexOf(key)
    return i < 0 ? "" : (r[i] ?? "").trim()
  }
  return rows.map((r) => {
    const mobile = cell(r, "mobile")
    const expertise = splitExpertise(cell(r, "expertise"))
    return {
      fullName: cell(r, "fullName"),
      email: cell(r, "email"),
      designation: cell(r, "designation"),
      ...(mobile ? { mobile } : {}),
      ...(expertise.length ? { expertise } : {}),
    }
  })
}
