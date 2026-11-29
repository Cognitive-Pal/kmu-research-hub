import { describe, expect, it } from "vitest"
import { newPasswordIssue } from "@/domain/passwords"

const person = { email: "asma@example.com", name: "Dr. Asma Qureshi" }

describe("newPasswordIssue", () => {
  it("accepts a fine password", () => {
    expect(newPasswordIssue("shoulder-orchard-58", person)).toBeNull()
  })

  it("names the broken rule", () => {
    expect(newPasswordIssue("short", person)).toMatch("8 characters")
    expect(newPasswordIssue("ASMA@example.com", person)).toMatch(
      "email or name"
    )
    expect(
      newPasswordIssue("PINE-7341-RIVER", {
        ...person,
        oneTimePassword: "PINE-7341-RIVER",
      })
    ).toMatch("one-time password")
  })
})
