import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedInstituteAdmin,
  seedStudent,
  seedSupervisor,
  seedTag,
  tagPerson,
  viewerFor,
} from "@/server/__tests__/seed"
import { research } from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { viewerFor as viewerOfUser } from "@/server/viewer.server"
import { researchAccess } from "@/server/services/access.server"
import {
  addKmuCoSupervisor,
  coSupervisedList,
  coSupervisedView,
  decideOutsideCoSupervisor,
  outsideCoSupervisorApprovals,
  removeCoSupervisor,
  requestOutsideCoSupervisor,
  searchCoSupervisors,
} from "@/server/services/cosupervisor.server"
import { acceptInvitation } from "@/server/services/onboarding.server"
import {
  researchView,
  saveDraft,
  sendToSupervisor,
} from "@/server/services/research.server"
import {
  acceptRequest,
  approveTitle,
  confirmStudent,
} from "@/server/services/supervision.server"
import type { Membership } from "@/domain/authz"
import "@/server/jobs/register-all.server"

afterAll(closeTestDb)
let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "cosupervisor_requests",
    "research_members",
    "research_events",
    "similarity_checks",
    "supervision_confirmations",
    "supervision_requests",
    "research",
    "invitations",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "jobs_outbox",
    "counters",
    "audit_log",
    "tags",
  ])
  await seedInstitute(testDb())
  await seedInstitute(testDb(), { id: "ins_pic", code: "PIC" })
  await seedStudent(testDb(), "usr_ayesha")
  await seedSupervisor(testDb(), "usr_farah")
  await seedSupervisor(testDb(), "usr_bilal", { instituteId: "ins_pic" })
  await seedSupervisor(testDb(), "usr_hina", { instituteId: "ins_pic" })
  await seedTag(testDb(), "tag_stroke", "Stroke", "interest")
  await seedTag(testDb(), "tag_spss", "SPSS", "skill")
  await tagPerson(testDb(), "usr_bilal", ["tag_stroke", "tag_spss"])
  await seedInstituteAdmin(testDb(), "usr_ipmr_admin")
  await seedInstituteAdmin(testDb(), "usr_pic_admin", {
    instituteId: "ins_pic",
  })
  t = testDeps()
})

const as = (userId: string, role: Membership["role"], instituteId: string) =>
  viewerFor(userId, [{ role, instituteId }])
const ayesha = as("usr_ayesha", "student", "ins_ipmr")
const farah = as("usr_farah", "supervisor", "ins_ipmr")
const bilal = as("usr_bilal", "supervisor", "ins_pic")
const ipmrAdmin = as("usr_ipmr_admin", "institute_admin", "ins_ipmr")
const picAdmin = as("usr_pic_admin", "institute_admin", "ins_pic")

/** A research Dr. Farah has accepted. */
async function acceptedResearch() {
  const { researchId } = await saveDraft(t.deps, ayesha, {
    title: "Core stability training for chronic low back pain in nurses",
    keywords: ["low back pain", "nurses", "core stability"],
    abstract:
      "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy.",
  })
  const { requestId } = await sendToSupervisor(t.deps, ayesha, {
    researchId,
    supervisorId: "usr_farah",
  })
  await confirmStudent(t.deps, farah, { requestId, studentId: "usr_ayesha" })
  await acceptRequest(t.deps, farah, requestId)
  await drainPendingJobs(testDb(), t.deps.ports, { olderThanMs: 0, limit: 50 })
  t.mailer.outbox.length = 0
  return researchId
}

const outside = {
  name: "Dr. Sameer Ahmed",
  email: "sameer@aku.example.com",
  organisation: "Aga Khan University",
  designation: "Associate Professor",
  reason: "Leads the spine clinic where the trial recruits its nurses.",
}

const coSupervisorOf = async (id: string) =>
  (
    await testDb()
      .select({ c: research.coSupervisorId })
      .from(research)
      .where(eq(research.id, id))
  )[0]?.c

describe("KMU co-supervisors", () => {
  it("finds KMU faculty by interest, adds one and emails them", async () => {
    const id = await acceptedResearch()
    const found = await searchCoSupervisors(t.deps, farah, {
      researchId: id,
      query: "strok",
    })
    expect(found.map((s) => s.userId)).toEqual(["usr_bilal"])
    expect(found[0]).toMatchObject({
      institute: "PIC",
      interests: ["Stroke"],
      placesLeft: 8,
    })

    await addKmuCoSupervisor(t.deps, farah, {
      researchId: id,
      userId: "usr_bilal",
    })
    expect(await coSupervisorOf(id)).toBe("usr_bilal")
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 50,
    })
    expect(t.mailer.outbox.map((m) => m.to).sort()).toEqual([
      "usr_ayesha@example.com",
      "usr_bilal@example.com",
    ])
    expect(await coSupervisedList(t.deps, bilal)).toMatchObject([
      { researchId: id, leadName: "usr_ayesha", supervisorName: "usr_farah" },
    ])

    await expect(
      addKmuCoSupervisor(t.deps, farah, { researchId: id, userId: "usr_hina" })
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "This research already has a co-supervisor.",
    })
  })

  it("matches a skill name", async () => {
    const id = await acceptedResearch()
    const found = await searchCoSupervisors(t.deps, farah, {
      researchId: id,
      query: "spss",
    })
    expect(found.map((s) => s.userId)).toEqual(["usr_bilal"])
  })

  it("keeps decisions with the main supervisor", async () => {
    const id = await acceptedResearch()
    await addKmuCoSupervisor(t.deps, farah, {
      researchId: id,
      userId: "usr_bilal",
    })
    await expect(
      approveTitle(t.deps, bilal, { researchId: id })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(
      addKmuCoSupervisor(t.deps, bilal, { researchId: id, userId: "usr_hina" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await removeCoSupervisor(t.deps, farah, { researchId: id })
    expect(await coSupervisorOf(id)).toBeNull()
  })
})

describe("outside co-supervisors", () => {
  it("waits for the institute admin, then invites a limited account", async () => {
    const id = await acceptedResearch()
    const { requestId } = await requestOutsideCoSupervisor(t.deps, farah, {
      researchId: id,
      ...outside,
    })
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 50,
    })
    expect(t.mailer.outbox.map((m) => m.to)).toEqual([
      "usr_ipmr_admin@example.com",
    ])
    expect(await coSupervisorOf(id)).toBeNull()
    expect(
      (await researchView(t.deps, ayesha, id)).pendingCoSupervisor
    ).toEqual({ name: outside.name, organisation: outside.organisation })

    await expect(
      decideOutsideCoSupervisor(t.deps, picAdmin, {
        requestId,
        decision: "approve",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect(
      await outsideCoSupervisorApprovals(t.deps, ipmrAdmin, "ins_ipmr")
    ).toMatchObject([
      { requestId, name: outside.name, supervisorName: "usr_farah" },
    ])
    await expect(
      outsideCoSupervisorApprovals(t.deps, picAdmin, "ins_ipmr")
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await decideOutsideCoSupervisor(t.deps, ipmrAdmin, {
      requestId,
      decision: "approve",
    })
    const sameerId = await coSupervisorOf(id)
    expect(sameerId).toBeTruthy()

    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 50,
    })
    const invite = t.mailer.outbox.find((m) => m.to === outside.email)
    const token = /\/invite\/([\w-]+)/.exec(invite!.text)![1]!
    await acceptInvitation(t.deps, {
      token,
      newPassword: "spine-clinic-orchard-26",
    })
    const sameer = await viewerOfUser(testDb(), {
      id: sameerId!,
      name: outside.name,
      email: outside.email,
    })
    expect(sameer.memberships).toEqual([
      { role: "external_cosupervisor", instituteId: null },
    ])
    expect(await researchAccess(testDb(), id, sameer)).toMatchObject({
      role: "co_supervisor",
      canRead: true,
      canComment: true,
      canDecide: false,
    })
    expect(await coSupervisedView(t.deps, sameer, id)).toMatchObject({
      supervisorName: "usr_farah",
      team: [{ name: "usr_ayesha" }],
    })
    await expect(coSupervisedView(t.deps, ayesha, id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })

  it("tells the supervisor when the admin refuses", async () => {
    const id = await acceptedResearch()
    const { requestId } = await requestOutsideCoSupervisor(t.deps, farah, {
      researchId: id,
      ...outside,
    })
    await decideOutsideCoSupervisor(t.deps, ipmrAdmin, {
      requestId,
      decision: "refuse",
      note: "Please choose someone from KMU faculty first.",
    })
    expect(await coSupervisorOf(id)).toBeNull()
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 50,
    })
    const last = t.mailer.outbox.at(-1)
    expect(last?.to).toBe("usr_farah@example.com")
    expect(last?.text).toContain(
      "Please choose someone from KMU faculty first."
    )
  })
})
