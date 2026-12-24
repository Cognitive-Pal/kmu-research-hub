import { describe, expect, it } from "vitest"
import { DESIGNATIONS, supervisorProfileInput } from "@/domain/staff"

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

  it("takes any number of places from 1 up", () => {
    for (const placesPerSession of [1, 3, 13, 250])
      expect(
        supervisorProfileInput.parse({ ...ok, placesPerSession })
          .placesPerSession
      ).toBe(placesPerSession)
  })

  it("takes places as typed text and explains a bad value", () => {
    expect(
      supervisorProfileInput.parse({ ...ok, placesPerSession: "7" })
        .placesPerSession
    ).toBe(7)
    for (const placesPerSession of [
      "",
      "abc",
      "4.5",
      "0",
      "-2",
      "99999999999",
    ]) {
      const r = supervisorProfileInput.safeParse({ ...ok, placesPerSession })
      expect(r.error?.issues[0]?.message).toBe(
        "Enter a whole number, 1 or more."
      )
    }
  })

  it("offers teaching, clinical and visiting designations, Other last", () => {
    expect(DESIGNATIONS).toEqual([
      "Lecturer",
      "Assistant Professor",
      "Associate Professor",
      "Professor",
      "Demonstrator",
      "Teaching Assistant",
      "Clinical Supervisor",
      "Visiting Faculty",
      "Co Supervisor",
      "Other",
    ])
  })
})
