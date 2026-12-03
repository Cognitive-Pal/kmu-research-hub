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
