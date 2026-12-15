import { describe, expect, it } from "vitest"
import { AppError } from "@/lib/app-error"
import { formError } from "@/lib/form-error"

describe("formError", () => {
  it("shows a field error only under its field", () => {
    const msg = "This email already has a Research Hub account."
    const err = new AppError("CONFLICT", msg, { email: msg })
    expect(formError(err)).toEqual({ issues: { email: msg }, notice: null })
  })
  it("keeps a summary notice that differs from the field errors", () => {
    const err = new AppError("VALIDATION", "Check the highlighted fields.", {
      name: "Write the name.",
    })
    expect(formError(err)).toEqual({
      issues: { name: "Write the name." },
      notice: "Check the highlighted fields.",
    })
  })
  it("shows an error with no field as a notice", () => {
    const err = new AppError("CONFLICT", "Someone else changed this.")
    expect(formError(err)).toEqual({
      issues: {},
      notice: "Someone else changed this.",
    })
  })
  it("shows a form-level issue, which has no field, as a notice", () => {
    const msg = "Please complete the check and try again."
    const err = new AppError("VALIDATION", msg, { _: msg })
    expect(formError(err)).toEqual({ issues: {}, notice: msg })
  })
  it("hides an unknown error behind the fallback", () => {
    expect(formError(new Error("boom"), "Try again.")).toEqual({
      issues: {},
      notice: "Try again.",
    })
  })
})
