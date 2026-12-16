import { describe, expect, it } from "vitest"
import {
  facultyRows,
  matchColumns,
  missingFields,
} from "@/features/supervisors/faculty-columns"

describe("matchColumns", () => {
  it("matches common headers and leaves the rest skipped", () => {
    expect(
      matchColumns(["Sr", "Faculty Name", "Designation", "E-mail", "Cell No"])
    ).toEqual([null, "fullName", "designation", "email", "mobile"])
  })

  it("skips an expertise column: supervisors pick interests themselves", () => {
    expect(matchColumns(["Name", "Expertise"])).toEqual(["fullName", null])
  })

  it("uses each field once", () => {
    expect(matchColumns(["Name", "Father name"])).toEqual(["fullName", null])
  })
})

describe("missingFields", () => {
  it("names required fields with no column", () => {
    expect(missingFields(["fullName", null])).toEqual(["Email", "Designation"])
  })
})

describe("facultyRows", () => {
  it("builds rows from the mapped columns", () => {
    expect(
      facultyRows(
        [["Dr. A", " a@x.com ", "Lecturer", "", "pain; rehab"]],
        ["fullName", "email", "designation", "mobile", null]
      )
    ).toEqual([
      {
        fullName: "Dr. A",
        email: "a@x.com",
        designation: "Lecturer",
      },
    ])
  })
})
