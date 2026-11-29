import { describe, expect, it } from "vitest"
import { hasRole, instituteIdsFor, requireRole } from "@/domain/authz"
import type { Viewer } from "@/domain/authz"

const v = (memberships: Viewer["memberships"]): Viewer => ({
  userId: "u",
  name: "N",
  email: "n@x.com",
  memberships,
  mustChangePassword: false,
  slipExpired: false,
})

describe("authz", () => {
  const admin = v([
    { role: "institute_admin", instituteId: "ins_ipmr" },
    { role: "supervisor", instituteId: "ins_ipmr" },
  ])
  it("checks role and institute together", () => {
    expect(hasRole(admin, "institute_admin", "ins_ipmr")).toBe(true)
    expect(hasRole(admin, "institute_admin", "ins_pic")).toBe(false)
    expect(hasRole(admin, "supervisor")).toBe(true)
  })
  it("lets the KMU admin act on any institute only for kmu_admin checks", () => {
    const kmu = v([{ role: "kmu_admin", instituteId: null }])
    expect(hasRole(kmu, "kmu_admin")).toBe(true)
    expect(hasRole(kmu, "institute_admin", "ins_ipmr")).toBe(false)
  })
  it("throws FORBIDDEN with a plain message", () => {
    expect(() => requireRole(admin, "kmu_admin")).toThrow(
      expect.objectContaining({ code: "FORBIDDEN" })
    )
    expect(() =>
      requireRole(admin, ["kmu_admin", "institute_admin"], "ins_ipmr")
    ).not.toThrow()
  })
  it("lists institutes for a role", () => {
    expect(instituteIdsFor(admin, "institute_admin")).toEqual(["ins_ipmr"])
  })
})
