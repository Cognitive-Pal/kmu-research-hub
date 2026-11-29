import { describe, expect, it } from "vitest"
import {
  editDistance,
  isValidCode,
  normaliseEnrollment,
  normaliseName,
  normaliseTitle,
} from "@/domain/text"

describe("normaliseTitle", () => {
  it("lowercases, strips accents and punctuation, and drops filler words", () => {
    expect(
      normaliseTitle(
        "The Effect of Core-Stability Exercises on Low Back Pain among Nurses!"
      )
    ).toBe("core stability exercises low back pain nurses")
  })
  it("treats & as and, collapses spaces", () => {
    expect(normaliseTitle("  Pain   &  function in Café workers ")).toBe(
      "pain and function cafe workers"
    )
  })
  it("never returns an empty string for a non-empty title made only of filler", () => {
    expect(normaliseTitle("The Study")).toBe("the study")
  })
})

describe("normaliseName", () => {
  it("ignores titles, case, dots and extra spaces", () => {
    expect(normaliseName("  Dr. AYESHA   khan ")).toBe("ayesha khan")
    expect(normaliseName("Muhammad  Usman Ali")).toBe("muhammad usman ali")
  })
})

describe("isValidCode", () => {
  it("accepts 2 to 8 uppercase letters and digits", () => {
    expect(isValidCode("IPMR")).toBe(true)
    expect(isValidCode("MSPT2")).toBe(true)
    expect(isValidCode("I")).toBe(false)
    expect(isValidCode("ipmr")).toBe(false)
    expect(isValidCode("IP-MR")).toBe(false)
    expect(isValidCode("ABCDEFGHI")).toBe(false)
  })
})

describe("editDistance", () => {
  it("counts insertions, deletions and substitutions", () => {
    expect(editDistance("KMU/2021/04718", "KMU/2021/04781")).toBe(2)
    expect(editDistance("abc", "abc")).toBe(0)
    expect(editDistance("", "ab")).toBe(2)
  })
})

describe("normaliseEnrollment", () => {
  it("uppercases and removes spaces", () => {
    expect(normaliseEnrollment(" 21-ipmr-0147 ")).toBe("21-IPMR-0147")
  })
})
