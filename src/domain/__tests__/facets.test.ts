import { describe, expect, it } from "vitest"
import { withCounts } from "../facets"

describe("withCounts", () => {
  const reference = [
    { value: "AMC", label: "Ayub Medical College" },
    { value: "IPMR", label: "KMU IPMR" },
    { value: "KMC", label: "Khyber Medical College" },
  ]

  it("keeps every reference option, with 0 when the results have none", () => {
    expect(withCounts(reference, [])).toEqual([
      { value: "AMC", label: "Ayub Medical College", count: 0 },
      { value: "IPMR", label: "KMU IPMR", count: 0 },
      { value: "KMC", label: "Khyber Medical College", count: 0 },
    ])
  })

  it("puts options with results first, most first, and keeps counted values the reference lacks", () => {
    expect(
      withCounts(reference, [
        { value: "KMC", label: "Khyber Medical College", count: 2 },
        { value: "IPMR", label: "KMU IPMR", count: 5 },
        { value: "Old DPT", label: "Old DPT", count: 1 },
      ]).map((o) => [o.value, o.count])
    ).toEqual([
      ["IPMR", 5],
      ["KMC", 2],
      ["Old DPT", 1],
      ["AMC", 0],
    ])
  })
})
