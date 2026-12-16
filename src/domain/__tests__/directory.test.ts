import { describe, expect, it } from "vitest"
import { contactInput, peopleQuery, toPersonCard } from "@/domain/directory"

const row = {
  userId: "u_amna",
  name: "Amna Khan",
  email: "amna@example.com",
  mobile: "03124567890",
  cnic: "1730112345671",
  enrollmentNo: "21-IPMR-0147",
  registrationNo: "KMU/2021/04718",
  institute: "Institute of Physical Medicine",
  program: "Doctor of Physical Therapy",
  semester: 7,
  designation: null,
  interests: ["Stroke"],
  skills: ["SPSS"],
}

describe("toPersonCard", () => {
  it("keeps only public fields", () => {
    const card = toPersonCard(row)
    expect(card).toEqual({
      id: "u_amna",
      name: "Amna Khan",
      institute: "Institute of Physical Medicine",
      line: "Doctor of Physical Therapy · Semester 7",
      interests: ["Stroke"],
      skills: ["SPSS"],
    })
    const text = JSON.stringify(card)
    for (const secret of ["amna@example.com", "0312", "17301", "0147", "04718"])
      expect(text).not.toContain(secret)
  })
  it("shows the designation for supervisors", () => {
    const card = toPersonCard({
      ...row,
      program: null,
      semester: null,
      designation: "Professor",
    })
    expect(card.line).toBe("Professor")
  })
})

describe("peopleQuery", () => {
  it("defaults to students and drops an empty search", () => {
    expect(peopleQuery.parse({ q: "  " })).toEqual({ tab: "students" })
  })
})

describe("contactInput", () => {
  const ok = {
    recipientId: "u_amna",
    senderName: "Dr Bilal",
    senderEmail: "bilal@example.com",
    subject: "Your stroke project",
    message: "I would like to talk about your interest in stroke rehab.",
    turnstileToken: "t",
  }
  it("accepts a normal message", () => {
    expect(contactInput.safeParse(ok).success).toBe(true)
  })
  it("refuses a too-short message", () => {
    const r = contactInput.safeParse({ ...ok, message: "hi" })
    expect(r.error?.issues[0]?.message).toBe("Write at least 20 characters.")
  })
})
