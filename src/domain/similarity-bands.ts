export type Band = "original" | "review" | "blocked"

export const BAND_LABEL: Record<Band, string> = {
  original: "Looks original",
  review: "Similar work exists",
  blocked: "Blocked",
}

export function bandFor(
  score: number,
  rules: { warnAt: number; blockAt: number }
): Band {
  if (score >= rules.blockAt) return "blocked"
  if (score >= rules.warnAt) return "review"
  return "original"
}
