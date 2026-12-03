import { describe, expect, it } from "vitest"
import { meaningScore, scoreCandidates } from "@/domain/scoring"
import type { Candidate } from "@/domain/scoring"

const rules = { warnAt: 50, blockAt: 80, meaningFloor: 0.55, meaningCeil: 0.92 }
const c = (over: Partial<Candidate>): Candidate => ({
  id: "r",
  title: "T",
  titleNorm: "t",
  researchCode: null,
  year: 2021,
  programCode: "DPT",
  instituteCode: "IPMR",
  supervisorName: null,
  source: "submitted",
  wording: 0,
  cosine: null,
  ...over,
})

describe("meaningScore", () => {
  it("maps cosine onto 0..100 between floor and ceiling", () => {
    expect(meaningScore(0.55, 0.55, 0.92)).toBe(0)
    expect(meaningScore(0.92, 0.55, 0.92)).toBe(100)
    expect(meaningScore(0.735, 0.55, 0.92)).toBe(50)
    expect(meaningScore(0.2, 0.55, 0.92)).toBe(0)
    expect(meaningScore(0.99, 0.55, 0.92)).toBe(100)
    expect(meaningScore(null, 0.55, 0.92)).toBe(0)
  })
})

describe("scoreCandidates", () => {
  it("takes the highest of the three layers for each candidate", () => {
    const r = scoreCandidates(
      "core stability nurses low back pain",
      [
        c({ id: "a", wording: 0.84, cosine: 0.9 }),
        c({ id: "b", wording: 0.3, cosine: 0.6 }),
      ],
      rules
    )
    expect(r.matches[0]).toMatchObject({
      id: "a",
      wording: 84,
      meaning: 95,
      exact: 0,
      score: 95,
    })
    expect(r.overall).toBe(95)
    expect(r.band).toBe("blocked")
  })
  it("scores an exact normalised title as 100", () => {
    const r = scoreCandidates(
      "core stability nurses",
      [c({ id: "x", titleNorm: "core stability nurses", wording: 1 })],
      rules
    )
    expect(r.matches[0]).toMatchObject({ exact: 100, score: 100 })
  })
  it("is original with no candidates", () => {
    expect(scoreCandidates("x", [], rules)).toEqual({
      overall: 0,
      band: "original",
      matches: [],
    })
  })
  it("keeps the top five, newest first on ties", () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      c({ id: `r${i}`, wording: 0.6, year: 2015 + i })
    )
    const r = scoreCandidates("t2", many, rules)
    expect(r.matches.map((m) => m.id)).toEqual(["r7", "r6", "r5", "r4", "r3"])
    expect(r.band).toBe("review")
  })
})
