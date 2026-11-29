import { describe, expect, it } from "vitest"
import { homePathFor } from "@/domain/home"
import type { Viewer } from "@/domain/authz"

const v = (memberships: Viewer["memberships"]): Viewer => ({
  userId: "u",
  name: "n",
  email: "e",
  memberships,
  mustChangePassword: false,
  slipExpired: false,
})

describe("homePathFor", () => {
  it("sends each role to its home, admins first", () => {
    expect(
      homePathFor(
        v([
          { role: "supervisor", instituteId: "i" },
          { role: "institute_admin", instituteId: "i" },
        ])
      )
    ).toBe("/admin")
    expect(homePathFor(v([{ role: "kmu_admin", instituteId: null }]))).toBe(
      "/kmu"
    )
    expect(homePathFor(v([{ role: "supervisor", instituteId: "i" }]))).toBe(
      "/supervisor"
    )
    expect(homePathFor(v([{ role: "student", instituteId: null }]))).toBe(
      "/home"
    )
    expect(
      homePathFor(v([{ role: "external_cosupervisor", instituteId: null }]))
    ).toBe("/co-supervised")
    expect(homePathFor(v([]))).toBe("/library")
  })
  it("sends anyone with a one-time password to choose their own", () => {
    expect(homePathFor({ ...v([]), mustChangePassword: true })).toBe(
      "/first-sign-in"
    )
  })
})
