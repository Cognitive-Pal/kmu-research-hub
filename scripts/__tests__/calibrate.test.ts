import { describe, expect, it } from "vitest"
import { bestThresholds, confusion } from "../calibrate-meaning"

const pairs = [
  ...Array.from({ length: 10 }, (_, i) => ({
    cos: 0.93 + i * 0.005,
    label: "same" as const,
  })),
  ...Array.from({ length: 10 }, (_, i) => ({
    cos: 0.78 + i * 0.005,
    label: "similar" as const,
  })),
  ...Array.from({ length: 10 }, (_, i) => ({
    cos: 0.4 + i * 0.02,
    label: "different" as const,
  })),
]

describe("bestThresholds", () => {
  it("separates clearly labelled pairs", () => {
    const r = bestThresholds(pairs)
    expect(r.accuracy).toBeGreaterThanOrEqual(0.9)
    expect(r.floor).toBeLessThan(r.ceil)
    expect(r.floor).toBeGreaterThanOrEqual(0.3)
    expect(r.ceil).toBeLessThanOrEqual(0.99)
  })
})

describe("confusion", () => {
  it("counts each label against the band its meaning score lands in", () => {
    const { floor, ceil } = bestThresholds(pairs)
    const table = confusion(pairs, floor, ceil)
    expect(table.same.blocked + table.same.review + table.same.original).toBe(
      10
    )
    expect(table.different.original).toBe(10)
  })
})
