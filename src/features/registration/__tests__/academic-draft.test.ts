import { describe, expect, it } from "vitest"
import {
  batchOptions,
  checkDraft,
  clearChangedErrors,
  draftFrom,
  emptyDraft,
} from "@/features/registration/academic-draft"

const filled = {
  ...emptyDraft,
  instituteId: "ins_ipmr",
  programId: "prg_dpt",
  semester: "9",
  enrollmentNo: "21-IPMR-0147",
  registrationNo: "KMU/2021/04718",
  mobile: "0312-4567890",
  cnic: "17301-1234567-1",
  batch: "2021 to 2026",
}

describe("academic draft", () => {
  it("turns a filled draft into the server input", () => {
    const r = checkDraft(filled)
    expect(r).toMatchObject({ ok: true, input: { semester: 9 } })
    if (r.ok) expect(r.input.cardPhotoFileId).toBeUndefined()
  })
  it("reports the first problem of each field", () => {
    expect(
      checkDraft({ ...filled, mobile: "12", semester: "", cnic: "1" })
    ).toEqual({
      ok: false,
      issues: {
        mobile: "Enter a mobile number like 0312-4567890.",
        cnic: expect.any(String),
      },
    })
  })
  it("round-trips stored details", () => {
    const r = checkDraft(filled)
    if (!r.ok) throw new Error("expected a valid draft")
    expect(draftFrom(r.input)).toEqual(filled)
  })
  it("clears only the errors of changed fields", () => {
    const errors = { enrollmentNo: "Taken.", mobile: "Bad." }
    expect(
      clearChangedErrors(errors, filled, { ...filled, enrollmentNo: "x" })
    ).toEqual({ mobile: "Bad." })
  })
  it("offers the last eight intake years", () => {
    const years = batchOptions(new Date("2026-11-29"))
    expect(years).toHaveLength(8)
    expect(years[0]).toBe("2026 to 2031")
    expect(years[7]).toBe("2019 to 2024")
  })
})
