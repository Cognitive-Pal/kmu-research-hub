import { describe, expect, it } from "vitest"
import { supervisorProfileInput } from "@/domain/staff"

describe("supervisorProfileInput", () => {
  const ok = {
    designation: "Assistant Professor",
    placesPerSession: 8,
  }

  it("needs a designation and places; the bio is optional", () => {
    expect(supervisorProfileInput.parse(ok)).toEqual(ok)
    expect(
      supervisorProfileInput.safeParse({ ...ok, designation: "" }).success
    ).toBe(false)
  })

  it("keeps places per session between 4 and 12", () => {
    expect(
      supervisorProfileInput.safeParse({ ...ok, placesPerSession: 3 }).success
    ).toBe(false)
    expect(
      supervisorProfileInput.safeParse({ ...ok, placesPerSession: 13 }).success
    ).toBe(false)
  })
})
