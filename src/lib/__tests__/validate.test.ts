import { describe, expect, it } from "vitest"
import { z } from "zod"
import { toAppError } from "@/lib/app-error"
import { validate } from "@/lib/validate"

describe("validate", () => {
  it("throws an error that maps to VALIDATION with field issues", () => {
    const v = validate(z.object({ password: z.string().min(8, "Too short.") }))
    let caught: unknown
    try {
      v.parse({ password: "x" })
    } catch (e) {
      caught = e
    }
    expect(toAppError(caught)).toMatchObject({
      code: "VALIDATION",
      issues: { password: "Too short." },
    })
  })
})
