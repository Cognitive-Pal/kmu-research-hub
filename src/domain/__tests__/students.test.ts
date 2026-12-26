import { describe, expect, it } from "vitest"
import {
  academicInput,
  accountInput,
  formatCnic,
  formatMobile,
  normaliseCnic,
  normaliseMobile,
} from "@/domain/students"

const base = {
  instituteId: "ins_ipmr",
  programId: "prg_dpt",
  semester: 9,
  enrollmentNo: "21-IPMR-0147",
  registrationNo: "KMU/2021/04718",
  mobile: "0312-4567890",
  cnic: "17301-1234567-1",
  batch: "2021 to 2026",
}
const otherInstitute = {
  ...base,
  instituteId: "other",
  otherInstituteName: "Swat College of Rehabilitation Sciences",
  otherInstituteCity: "Mingora",
  programId: "other",
  otherProgramName: "Doctor of Physical Therapy",
  programLevel: "undergraduate",
}

describe("student inputs", () => {
  it("accepts a complete academic form, with or without a card photo", () => {
    expect(academicInput.safeParse(base).success).toBe(true)
    expect(
      academicInput.safeParse({ ...base, cardPhotoFileId: "fil_1" }).success
    ).toBe(true)
  })
  it("needs name and city for an unlisted institute, and then an unlisted program", () => {
    expect(
      academicInput.safeParse({ ...base, instituteId: "other" }).success
    ).toBe(false)
    expect(
      academicInput.safeParse({ ...otherInstitute, programId: "prg_dpt" })
        .success
    ).toBe(false)
    expect(academicInput.safeParse(otherInstitute).success).toBe(true)
  })
  it("needs a name and level for an unlisted program", () => {
    expect(
      academicInput.safeParse({ ...base, programId: "other" }).success
    ).toBe(false)
  })
  it("needs only the institute and program, and still checks what is typed", () => {
    const { instituteId, programId } = base
    const r = academicInput.safeParse({
      instituteId,
      programId,
      enrollmentNo: "",
      cnic: " ",
    })
    expect(r.data).toEqual({ instituteId, programId })
    expect(academicInput.safeParse({ ...base, cnic: "123" }).success).toBe(
      false
    )
  })
  it("rejects a password equal to the email or name", () => {
    const account = { fullName: "Ayesha Khan", email: "ayesha@example.com" }
    expect(
      accountInput.safeParse({ ...account, password: "AYESHA@example.com" })
        .success
    ).toBe(false)
    expect(
      accountInput.safeParse({ ...account, password: "ayesha khan" }).success
    ).toBe(false)
    expect(
      accountInput.safeParse({ ...account, password: "hamstring-season-41" })
        .success
    ).toBe(true)
  })
  it("normalises and formats mobile numbers", () => {
    expect(normaliseMobile("0312 4567890")).toBe("03124567890")
    expect(normaliseMobile("+923124567890")).toBe("03124567890")
    expect(normaliseMobile("0412-4567890")).toBeNull()
    expect(formatMobile("03124567890")).toBe("0312-4567890")
  })
  it("normalises and formats CNIC or B-Form numbers", () => {
    expect(normaliseCnic("17301-1234567-1")).toBe("1730112345671")
    expect(normaliseCnic("1730112345671")).toBe("1730112345671")
    expect(normaliseCnic("17301-123456-1")).toBeNull()
    expect(formatCnic("1730112345671")).toBe("17301-1234567-1")
  })
  it("refuses a malformed CNIC or B-Form number", () => {
    const r = academicInput.safeParse({ ...base, cnic: "12345" })
    expect(r.error?.issues[0]?.message).toBe(
      "Enter your CNIC or B-Form number like 17301-1234567-1."
    )
  })
})
