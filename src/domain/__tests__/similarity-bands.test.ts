import { describe, expect, it } from "vitest"
import { BAND_LABEL, bandFor } from "@/domain/similarity-bands"

const rules = { warnAt: 50, blockAt: 80 }
describe("bandFor", () => {
  it("splits at the rule limits", () => {
    expect(bandFor(49, rules)).toBe("original")
    expect(bandFor(50, rules)).toBe("review")
    expect(bandFor(79, rules)).toBe("review")
    expect(bandFor(80, rules)).toBe("blocked")
  })
  it("uses the fixed words", () => {
    expect(BAND_LABEL).toEqual({
      original: "Looks original",
      review: "Similar work exists",
      blocked: "Blocked",
    })
  })
})
