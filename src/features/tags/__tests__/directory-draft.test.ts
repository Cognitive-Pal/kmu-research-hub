import { describe, expect, it } from "vitest"
import {
  checkDirectoryDraft,
  clearDirectoryErrors,
  emptyDirectoryDraft,
} from "@/features/tags/directory-draft"

const stroke = { id: "tag_a", name: "Stroke" }

describe("checkDirectoryDraft", () => {
  it("names the empty picker", () => {
    expect(checkDirectoryDraft(emptyDirectoryDraft)).toEqual({
      ok: false,
      issues: {
        interestIds: "Pick at least one research interest.",
        skillIds: "Pick at least one skill.",
      },
    })
  })

  it("sends ids only", () => {
    const r = checkDirectoryDraft({
      interests: [stroke],
      skills: [{ id: "tag_b", name: "SPSS" }],
      listed: true,
    })
    expect(r).toEqual({
      ok: true,
      input: { interestIds: ["tag_a"], skillIds: ["tag_b"], listed: true },
    })
  })
})

describe("clearDirectoryErrors", () => {
  it("drops only the error of the picker that changed", () => {
    const errors = { interestIds: "a", skillIds: "b", mobile: "c" }
    const next = { ...emptyDirectoryDraft, interests: [stroke] }
    expect(clearDirectoryErrors(errors, emptyDirectoryDraft, next)).toEqual({
      skillIds: "b",
      mobile: "c",
    })
  })
})
