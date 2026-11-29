import { describe, expect, it } from "vitest"
import { z } from "zod"
import { AppError, toAppError } from "@/lib/app-error"

describe("toAppError", () => {
  it("keeps an AppError as it is", () => {
    const e = new AppError("FORBIDDEN", "Not yours.")
    expect(toAppError(e)).toBe(e)
  })
  it("turns a ZodError into VALIDATION with field issues", () => {
    const r = z
      .object({ title: z.string().min(10, "Too short.") })
      .safeParse({ title: "x" })
    const e = toAppError(r.error)
    expect(e.code).toBe("VALIDATION")
    expect(e.issues).toEqual({ title: "Too short." })
  })
  it("maps a unique violation (23505) to CONFLICT", () => {
    expect(toAppError({ cause: { code: "23505" } }).code).toBe("CONFLICT")
  })
  it("hides unknown errors behind INTERNAL", () => {
    const e = toAppError(new Error("connection string leaked"))
    expect(e.code).toBe("INTERNAL")
    expect(e.message).not.toContain("connection")
  })
})
