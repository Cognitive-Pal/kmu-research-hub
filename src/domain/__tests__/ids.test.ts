import { describe, expect, it } from "vitest"
import { newId } from "@/domain/ids"

describe("newId", () => {
  it("is prefixed, url-safe and unique", () => {
    const a = newId("res")
    expect(a).toMatch(/^res_[0-9a-z]{26}$/)
    expect(new Set(Array.from({ length: 1000 }, () => newId("res"))).size).toBe(
      1000
    )
  })
})
