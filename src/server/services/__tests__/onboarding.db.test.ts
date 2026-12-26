import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, supervisors } from "@/server/db/schema.server"
import {
  acceptInvitation,
  invitationInfo,
  saveSupervisorProfile,
  supervisorProfile,
} from "@/server/services/onboarding.server"
import { registerFacultyAccount } from "@/server/services/faculty.server"
import { inviteAccount } from "@/server/services/staff.server"
import { viewerFor } from "@/server/viewer.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"

afterAll(closeTestDb)

const kmuAdmin: Viewer = {
  userId: "usr_kmu",
  name: "Nadia Rehman",
  email: "nadia@example.com",
  memberships: [{ role: "kmu_admin", instituteId: null }],
}
const asma = { fullName: "Dr. Asma Qureshi", email: "asma@example.com" }

let t: ReturnType<typeof testDeps>

beforeEach(async () => {
  await resetTestDb([
    "supervisors",
    "invitations",
    "memberships",
    "profiles",
    "institutes",
    "audit_log",
    "jobs_outbox",
  ])
  const at = new Date()
  await testDb().insert(institutes).values({
    id: "ins_ipmr",
    name: "IPMR institute",
    code: "IPMR",
    status: "constituent",
    city: "Peshawar",
    stage: "live",
    createdAt: at,
    updatedAt: at,
  })
  t = testDeps()
})

/** An institute admin invited by email. The token is only in the emailed link. */
async function invitedSupervisor() {
  const { userId } = await inviteAccount(t.deps, kmuAdmin, {
    purpose: "institute_admin",
    instituteId: "ins_ipmr",
    ...asma,
  })
  const { jobsOutbox } = await import("@/server/db/schema.server")
  const [job] = await testDb().select().from(jobsOutbox)
  const token = /\/invite\/([\w-]+)/.exec(String(job!.payload.text))![1]!
  return { userId, token }
}

/** A faculty member who registered themselves. */
async function registeredSupervisor() {
  const { userId } = await registerFacultyAccount(
    t.deps,
    {
      ...asma,
      password: "walnut-harbour-ledger",
      turnstileToken: "ok",
      instituteId: "ins_ipmr",
      designation: "Lecturer",
      cnic: "17301-7654321-3",
      mobile: "0333-9182736",
    },
    null
  )
  const user = (await t.auth.port.currentUser())!
  return { userId, viewer: await viewerFor(testDb(), user) }
}

describe("invitations", () => {
  it("sets the password, marks the link used and signs the person in", async () => {
    const { userId, token } = await invitedSupervisor()
    expect(await invitationInfo(t.deps, token)).toEqual({
      name: "Dr. Asma Qureshi",
      email: "asma@example.com",
      purpose: "institute_admin",
      instituteCode: "IPMR",
    })
    const r = await acceptInvitation(t.deps, {
      token,
      newPassword: "lumbar-monsoon-2026",
    })
    expect(r).toEqual({ to: "/admin" })
    expect(t.auth.users.get(userId)?.password).toBe("lumbar-monsoon-2026")
    expect((await t.auth.port.currentUser())?.id).toBe(userId)
    expect(await invitationInfo(t.deps, token)).toBeNull()
    await expect(
      acceptInvitation(t.deps, { token, newPassword: "another-one-2026" })
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      message:
        "This link has expired or was already used. Ask your institute admin for a new one.",
    })
  })

  it("treats unknown and expired links the same", async () => {
    const { token } = await invitedSupervisor()
    expect(await invitationInfo(t.deps, "nope-nope-nope-nope-00")).toBeNull()
    const { invitations } = await import("@/server/db/schema.server")
    await testDb()
      .update(invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
    expect(await invitationInfo(t.deps, token)).toBeNull()
    await expect(
      acceptInvitation(t.deps, { token, newPassword: "lumbar-monsoon-2026" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
  })
})

describe("supervisor profile", () => {
  it("saves the profile and checks the places per session", async () => {
    const s = await registeredSupervisor()
    const input = {
      designation: "Assistant Professor",
      placesPerSession: 10,
      bio: "Clinical trials in spinal pain.",
    }
    await saveSupervisorProfile(t.deps, s.viewer, input)
    const [row] = await testDb()
      .select()
      .from(supervisors)
      .where(eq(supervisors.userId, s.userId))
    expect(row).toMatchObject({
      ...input,
      profileCompletedAt: expect.any(Date),
    })
    expect(await supervisorProfile(t.deps, s.viewer)).toMatchObject({
      instituteCode: "IPMR",
      bio: input.bio,
    })
    await expect(
      saveSupervisorProfile(t.deps, s.viewer, { ...input, placesPerSession: 0 })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })
})
