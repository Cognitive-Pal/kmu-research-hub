import { describe, expect, it } from "vitest"
import { z } from "zod"
import "@/domain/zod-messages"

const first = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues[0]?.message

describe("plain-English zod messages", () => {
  it("says a missing value is required", () => {
    expect(first(z.object({ a: z.string() }), {})).toBe(
      "This field is required."
    )
    expect(first(z.string().min(1), "")).toBe("This field is required.")
  })

  it("names lengths in characters and items", () => {
    expect(first(z.string().min(3), "ab")).toBe("Use at least 3 characters.")
    expect(first(z.string().max(2000), "x".repeat(2001))).toBe(
      "Use at most 2,000 characters."
    )
    expect(first(z.array(z.string()).max(2), ["a", "b", "c"])).toBe(
      "Use at most 2 items."
    )
    expect(first(z.number().min(1), 0)).toBe("Enter 1 or more.")
  })

  it("explains formats and choices", () => {
    expect(first(z.email(), "nope")).toBe("Enter a valid email address.")
    expect(first(z.enum(["a", "b"]), "c")).toBe("Choose one of the options.")
  })

  it("keeps a message the schema gives", () => {
    expect(first(z.string().min(10, "Use at least 10 characters."), "a")).toBe(
      "Use at least 10 characters."
    )
  })
})
