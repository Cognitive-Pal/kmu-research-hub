import { describe, expect, it } from "vitest"
import { homePathFor, signInRole, tabForPath } from "@/domain/home"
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

describe("signInRole", () => {
  const both = v([
    { role: "supervisor", instituteId: "i" },
    { role: "institute_admin", instituteId: "i" },
  ])

  it("picks the role the chosen sign-in tab lets in, or none", () => {
    expect(signInRole(both, "supervisor")).toBe("supervisor")
    expect(signInRole(both, "institute_admin")).toBe("institute_admin")
    expect(signInRole(both, "student")).toBeNull()
    expect(signInRole(both, "kmu_admin")).toBeNull()
    expect(signInRole(v([]), "student")).toBeNull()
  })

  it("lets a co-supervisor from outside KMU in through the supervisor tab", () => {
    const outside = v([{ role: "external_cosupervisor", instituteId: null }])
    expect(signInRole(outside, "supervisor")).toBe("external_cosupervisor")
  })

  it("sends a person to the home of the role they signed in as", () => {
    expect(homePathFor(both, "supervisor")).toBe("/supervisor")
    expect(
      homePathFor({ ...both, mustChangePassword: true }, "supervisor")
    ).toBe("/first-sign-in")
  })
})

describe("tabForPath", () => {
  it("opens the tab of the area a person was sent from", () => {
    expect(tabForPath("/kmu/institutes")).toBe("kmu_admin")
    expect(tabForPath("/admin?tab=new")).toBe("institute_admin")
    expect(tabForPath("/supervisor")).toBe("supervisor")
    expect(tabForPath("/co-supervised/x")).toBe("supervisor")
    expect(tabForPath("/research/KMU-1")).toBeUndefined()
    expect(tabForPath("/kmuish")).toBeUndefined()
    expect(tabForPath(undefined)).toBeUndefined()
  })
})
