import { bandFor } from "./similarity-bands"
import type { Band } from "./similarity-bands"
import type { UniversityRules } from "./rules"

/** A compared record as the candidate query returns it. `wording` is trigram similarity 0..1. */
export type Candidate = {
  id: string
  title: string
  titleNorm: string
  researchCode: string | null
  year: number | null
  programCode: string | null
  instituteCode: string
  supervisorName: string | null
  source: "submitted" | "archive"
  wording: number
  cosine: number | null
}

/** One compared record as the report shows it; every score is 0..100. */
export type MatchView = {
  id: string
  title: string
  researchCode: string | null
  year: number | null
  program: string | null
  institute: string
  supervisor: string | null
  exact: number
  wording: number
  meaning: number
  score: number
}

type ScoringRules = Pick<
  UniversityRules,
  "warnAt" | "blockAt" | "meaningFloor" | "meaningCeil"
>

const MAX_MATCHES = 5
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** Cosine similarity mapped onto 0..100 between the calibrated floor and ceiling. */
export function meaningScore(
  cos: number | null,
  floor: number,
  ceil: number
): number {
  if (cos === null || Number.isNaN(cos)) return 0
  return Math.round(clamp01((cos - floor) / (ceil - floor)) * 100)
}

/** Each candidate scores the highest of its exact, wording and meaning layers; the report keeps the top five. */
export function scoreCandidates(
  titleNorm: string,
  cands: Array<Candidate>,
  rules: ScoringRules
): { overall: number; band: Band; matches: Array<MatchView> } {
  const all = cands.map<MatchView>((c) => {
    const exact = c.titleNorm === titleNorm ? 100 : 0
    const wording = Math.round(clamp01(c.wording) * 100)
    const meaning = meaningScore(
      c.cosine,
      rules.meaningFloor,
      rules.meaningCeil
    )
    return {
      id: c.id,
      title: c.title,
      researchCode: c.researchCode,
      year: c.year,
      program: c.programCode,
      institute: c.instituteCode,
      supervisor: c.supervisorName,
      exact,
      wording,
      meaning,
      score: Math.max(exact, wording, meaning),
    }
  })
  all.sort((a, b) => b.score - a.score || (b.year ?? 0) - (a.year ?? 0))
  const overall = all[0]?.score ?? 0
  return {
    overall,
    band: bandFor(overall, rules),
    matches: all.slice(0, MAX_MATCHES),
  }
}
