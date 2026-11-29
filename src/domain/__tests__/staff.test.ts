import { describe, expect, it } from "vitest"
import {
  accountState,
  facultyRow,
  splitExpertise,
  supervisorInput,
  supervisorProfileInput,
} from "@/domain/staff"

const now = new Date("2026-11-29T10:00:00Z")
const base = {
  deactivated: false,
  mustChangePassword: false,
  firstSignInAt: null,
  invitationExpiresAt: null,
}

describe("accountState", () => {
  it("is deactivated before anything else", () => {
    expect(
      accountState({ ...base, deactivated: true, firstSignInAt: now }, now)
    ).toBe("deactivated")
  })

  it("is not signed in while a slip password is in use", () => {
    expect(accountState({ ...base, mustChangePassword: true }, now)).toBe(
      "not_signed_in"
    )
    expect(
      accountState(
        { ...base, mustChangePassword: true, firstSignInAt: now },
        now
      )
    ).toBe("not_signed_in")
  })

  it("tells an open invitation from an expired one", () => {
    const later = new Date(now.getTime() + 1000)
    const earlier = new Date(now.getTime() - 1000)
    expect(accountState({ ...base, invitationExpiresAt: later }, now)).toBe(
      "invitation_sent"
    )
    expect(accountState({ ...base, invitationExpiresAt: earlier }, now)).toBe(
      "invitation_expired"
    )
  })

  it("is active once the person has chosen a password", () => {
    expect(accountState({ ...base, firstSignInAt: now }, now)).toBe("active")
  })
})

describe("supervisorInput", () => {
  const ok = {
    instituteId: "ins_ipmr",
    fullName: " Dr. Asma Qureshi ",
    designation: "Lecturer",
    email: "Asma@Example.com",
    access: "slip",
  }

  it("trims the name and lowercases the email", () => {
    expect(supervisorInput.parse(ok)).toMatchObject({
      fullName: "Dr. Asma Qureshi",
      email: "asma@example.com",
    })
  })

  it("checks the mobile number when one is given", () => {
    expect(
      supervisorInput.safeParse({ ...ok, mobile: "0333-9182736" }).success
    ).toBe(true)
    expect(supervisorInput.safeParse({ ...ok, mobile: "12345" }).success).toBe(
      false
    )
    expect(supervisorInput.safeParse({ ...ok, mobile: "" }).data?.mobile).toBe(
      undefined
    )
  })
})

describe("facultyRow", () => {
  it("names what is wrong with a row", () => {
    const r = facultyRow.safeParse({
      fullName: "Dr. X",
      email: "not-an-email",
      designation: "Lecturer",
    })
    expect(r.error?.issues[0]?.message).toBe("Email is not valid")
  })
})

describe("splitExpertise", () => {
  it("splits on commas and semicolons, drops blanks and repeats", () => {
    expect(splitExpertise("pain; manual therapy, ,pain")).toEqual([
      "pain",
      "manual therapy",
    ])
  })
})

describe("supervisorProfileInput", () => {
  const ok = {
    designation: "Assistant Professor",
    expertise: ["musculoskeletal"],
    placesPerSession: 8,
  }

  it("needs 1 to 6 areas of expertise", () => {
    expect(supervisorProfileInput.safeParse(ok).success).toBe(true)
    expect(
      supervisorProfileInput.safeParse({ ...ok, expertise: [] }).success
    ).toBe(false)
    expect(
      supervisorProfileInput.safeParse({
        ...ok,
        expertise: ["a1", "b2", "c3", "d4", "e5", "f6", "g7"],
      }).success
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
