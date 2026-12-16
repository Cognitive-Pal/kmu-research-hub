import { describe, expect, it } from "vitest"
import { directoryProfileInput, tagAddInput } from "@/domain/tags"

describe("directory profile input", () => {
  const ok = { interestIds: ["tag_a"], skillIds: ["tag_b"], listed: true }
  it("needs one interest and one skill", () => {
    expect(directoryProfileInput.safeParse(ok).success).toBe(true)
    const r = directoryProfileInput.safeParse({ ...ok, interestIds: [] })
    expect(r.error?.issues[0]?.message).toBe(
      "Pick at least one research interest."
    )
    const s = directoryProfileInput.safeParse({ ...ok, skillIds: [] })
    expect(s.error?.issues[0]?.message).toBe("Pick at least one skill.")
  })
  it("has no upper limit but drops repeats", () => {
    const many = Array.from({ length: 40 }, (_, i) => `tag_${i}`)
    const r = directoryProfileInput.parse({
      ...ok,
      interestIds: [...many, "tag_0"],
    })
    expect(r.interestIds).toHaveLength(40)
  })
  it("trims new tag names", () => {
    expect(tagAddInput.parse({ kind: "skill", name: "  SPSS " }).name).toBe(
      "SPSS"
    )
  })
})
