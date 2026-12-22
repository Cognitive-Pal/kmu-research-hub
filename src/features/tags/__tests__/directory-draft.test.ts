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
        interests: "Add at least one research interest.",
        skills: "Add at least one skill.",
      },
    })
  })

  it("sends names, typed ones included", () => {
    const r = checkDirectoryDraft({
      interests: [stroke],
      skills: [{ id: "", name: "Endoscopy" }],
      listed: true,
    })
    expect(r).toEqual({
      ok: true,
      input: { interests: ["Stroke"], skills: ["Endoscopy"], listed: true },
    })
  })
})

describe("clearDirectoryErrors", () => {
  it("drops only the error of the picker that changed", () => {
    const errors = { interests: "a", skills: "b", mobile: "c" }
    const next = { ...emptyDirectoryDraft, interests: [stroke] }
    expect(clearDirectoryErrors(errors, emptyDirectoryDraft, next)).toEqual({
      skills: "b",
      mobile: "c",
    })
  })
})
