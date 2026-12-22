import { describe, expect, it } from "vitest"
import { directoryProfileInput, tagAddInput } from "@/domain/tags"

describe("directory profile input", () => {
  const ok = { interests: ["Stroke"], skills: ["SPSS"], listed: true }
  it("needs one interest and one skill", () => {
    expect(directoryProfileInput.safeParse(ok).success).toBe(true)
    const r = directoryProfileInput.safeParse({ ...ok, interests: [] })
    expect(r.error?.issues[0]?.message).toBe(
      "Add at least one research interest."
    )
    const s = directoryProfileInput.safeParse({ ...ok, skills: [] })
    expect(s.error?.issues[0]?.message).toBe("Add at least one skill.")
  })
  it("has no upper limit but drops repeats in any case", () => {
    const many = Array.from({ length: 40 }, (_, i) => `Topic ${i}`)
    const r = directoryProfileInput.parse({
      ...ok,
      interests: [...many, "topic 0"],
    })
    expect(r.interests).toHaveLength(40)
  })
  it("trims typed names and refuses one too short", () => {
    const p = directoryProfileInput.parse({ ...ok, skills: ["  SPSS "] })
    expect(p.skills).toEqual(["SPSS"])
    const r = directoryProfileInput.safeParse({ ...ok, skills: [" R "] })
    expect(r.error?.issues[0]?.message).toBe("Use 2 to 120 characters.")
  })
  it("trims new tag names", () => {
    expect(tagAddInput.parse({ kind: "skill", name: "  SPSS " }).name).toBe(
      "SPSS"
    )
  })
})
