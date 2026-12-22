import { describe, expect, it } from "vitest"
import { facultyDetails, facultyRegisterInput } from "@/domain/faculty"

const details = {
  instituteId: "ins_ipmr",
  designation: "Assistant Professor",
  cnic: "17301-7654321-3",
  mobile: "0333-9182736",
}
const account = {
  fullName: "Dr. Asma Qureshi",
  email: "asma@example.com",
  password: "walnut-harbour-ledger",
  turnstileToken: "ok",
}

const issues = (v: unknown) =>
  facultyDetails.safeParse(v).error?.issues.map((i) => i.path[0])

describe("facultyDetails", () => {
  it("accepts an institute, designation, CNIC and mobile", () => {
    expect(facultyDetails.safeParse(details).success).toBe(true)
  })

  it("names every missing or malformed field", () => {
    expect(
      issues({ instituteId: "", designation: "", cnic: "1730", mobile: "12" })
    ).toEqual(["instituteId", "designation", "cnic", "mobile"])
  })
})

describe("facultyRegisterInput", () => {
  it("joins the account, the bot check and the faculty details", () => {
    expect(
      facultyRegisterInput.safeParse({ ...account, ...details }).success
    ).toBe(true)
  })

  it("keeps the account's password rules", () => {
    const r = facultyRegisterInput.safeParse({
      ...account,
      ...details,
      password: "asma@example.com",
    })
    expect(r.error?.issues[0]?.path).toEqual(["password"])
  })
})
