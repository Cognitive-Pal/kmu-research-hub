const FILLER = new Set([
  "a",
  "an",
  "the",
  "of",
  "in",
  "on",
  "among",
  "study",
  "effect",
  "effects",
])
const TITLES = /^(dr|prof|mr|mrs|ms|miss|engr)\.?\s+/

const fold = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** Title form used for the exact and wording layers. Must match the SQL in repos/research.server.ts. */
export function normaliseTitle(title: string): string {
  const words = fold(title)
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  const kept = words.filter((w) => !FILLER.has(w))
  return (kept.length ? kept : words).join(" ")
}

export function normaliseName(name: string): string {
  let s = fold(name).replace(/\./g, " ").replace(/\s+/g, " ").trim()
  while (TITLES.test(s)) s = s.replace(TITLES, "")
  return s
}

export const isValidCode = (code: string) => /^[A-Z0-9]{2,8}$/.test(code)

export const normaliseEnrollment = (v: string) =>
  v.replace(/\s+/g, "").toUpperCase()

export function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j]!
      prev[j] = Math.min(
        up + 1,
        prev[j - 1]! + 1,
        diag + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
      diag = up
    }
  }
  return prev[b.length]!
}
