import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import { research, similarityChecks, students } from "@/server/db/schema.server"
import {
  resendAfterRevision,
  saveDraft,
  sendToSupervisor,
} from "@/server/services/research.server"
import {
  acceptRequest,
  approveTitle,
  askRevision,
  confirmStudent,
  declineRequest,
  rejectTitle,
  requestDetail,
  requestsInbox,
} from "@/server/services/supervision.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { fakeEmbedder } from "@/server/ai/fake-embedder.server"
import { embeddingText } from "@/server/repos/similarity.server"
import { normaliseTitle } from "@/domain/text"
import "@/server/jobs/register-all.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "research_events",
    "similarity_checks",
    "supervision_confirmations",
    "supervision_requests",
    "research",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "jobs_outbox",
    "counters",
    "audit_log",
  ])
  await seedInstitute(testDb())
  await seedStudent(testDb(), "usr_ayesha")
  await seedSupervisor(testDb(), "usr_farah")
})

const farah = viewerFor("usr_farah", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])
const other = viewerFor("usr_other", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])
const keywords = ["low back pain", "nurses", "core stability"]
const abstract =
  "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy over eight weeks."
const TITLES: Record<string, string> = {
  usr_ayesha:
    "Effect of core stabilization exercise on chronic low back pain in night-shift nurses",
  usr_s1:
    "Prevalence of neck pain among university students using smartphones in Peshawar",
  usr_s2:
    "Balance training and fall risk in elderly diabetic patients with peripheral neuropathy",
}

async function sentResearch(
  t: ReturnType<typeof testDeps>,
  studentId = "usr_ayesha"
) {
  if (studentId !== "usr_ayesha") await seedStudent(testDb(), studentId)
  const student = viewerFor(studentId, [
    { role: "student", instituteId: "ins_ipmr" },
  ])
  const { researchId } = await saveDraft(t.deps, student, {
    title: TITLES[studentId]!,
    keywords,
    abstract,
  })
  const { requestId } = await sendToSupervisor(t.deps, student, {
    researchId,
    supervisorId: "usr_farah",
  })
  return { researchId, requestId }
}

async function addApprovedRecord(title: string) {
  const [embedding] = await fakeEmbedder().embed([
    embeddingText(title, keywords),
  ])
  await testDb()
    .insert(research)
    .values({
      id: "res_old",
      source: "archive",
      instituteId: "ins_ipmr",
      programId: "prg_dpt",
      title,
      titleNorm: normaliseTitle(title),
      keywords,
      stage: "completed",
      embedding,
      embeddingModel: "fake",
      year: 2022,
      researchCode: "IPMR-DPT-2022-004",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
}

const stageOf = async (id: string) =>
  (
    await testDb()
      .select({ stage: research.stage })
      .from(research)
      .where(eq(research.id, id))
  )[0]?.stage

async function accepted(t: ReturnType<typeof testDeps>, studentId?: string) {
  const r = await sentResearch(t, studentId)
  await confirmStudent(t.deps, farah, {
    requestId: r.requestId,
    studentId: studentId ?? "usr_ayesha",
  })
  await acceptRequest(t.deps, farah, r.requestId)
  return r
}

describe("supervisor decisions", () => {
  it("accepts, then approves and issues the Research ID", async () => {
    const t = testDeps()
    const { researchId } = await accepted(t)
    await approveTitle(t.deps, farah, { researchId })
    const [r] = await testDb()
      .select()
      .from(research)
      .where(eq(research.id, researchId))
    expect(r).toMatchObject({ stage: "title_approved" })
    expect(r?.researchCode).toMatch(/^IPMR-DPT-\d{4}-001$/)
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 20,
    })
    expect(t.mailer.outbox.at(-1)?.subject).toContain(r?.researchCode)
  })

  it("approves research drafted before the student chose a program", async () => {
    const t = testDeps()
    const { researchId } = await accepted(t)
    const where = eq(research.id, researchId)
    await testDb().update(research).set({ programId: null }).where(where)
    await approveTitle(t.deps, farah, { researchId })
    const [r] = await testDb().select().from(research).where(where)
    expect(r?.programId).toBe("prg_dpt")
    expect(r?.researchCode).toMatch(/^IPMR-DPT-/)
  })

  it("only the chosen supervisor can confirm or decide", async () => {
    const t = testDeps()
    const { requestId, researchId } = await sentResearch(t)
    await expect(
      confirmStudent(t.deps, other, { requestId, studentId: "usr_ayesha" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(acceptRequest(t.deps, other, requestId)).rejects.toMatchObject(
      { code: "FORBIDDEN" }
    )
    await expect(requestDetail(t.deps, other, requestId)).rejects.toMatchObject(
      { code: "FORBIDDEN" }
    )
    await expect(
      approveTitle(t.deps, other, { researchId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("refuses a supervisor of another institute", async () => {
    await seedInstitute(testDb(), { id: "ins_pic", code: "PIC" })
    const pic = viewerFor("usr_farah", [
      { role: "supervisor", instituteId: "ins_pic" },
    ])
    const t = testDeps()
    const { requestId } = await sentResearch(t)
    await expect(acceptRequest(t.deps, pic, requestId)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })

  it("needs the student confirmed before accepting, and remembers the first confirmation", async () => {
    const t = testDeps()
    const { requestId } = await sentResearch(t)
    await expect(acceptRequest(t.deps, farah, requestId)).rejects.toMatchObject(
      { code: "VALIDATION" }
    )
    await confirmStudent(t.deps, farah, { requestId, studentId: "usr_ayesha" })
    await confirmStudent(t.deps, farah, { requestId, studentId: "usr_ayesha" })
    await acceptRequest(t.deps, farah, requestId)
    const [s] = await testDb()
      .select()
      .from(students)
      .where(eq(students.userId, "usr_ayesha"))
    expect(s).toMatchObject({ firstConfirmedBy: "usr_farah" })
  })

  it("refuses to confirm someone who is not on the request", async () => {
    const t = testDeps()
    const { requestId } = await sentResearch(t)
    await expect(
      confirmStudent(t.deps, farah, { requestId, studentId: "usr_farah" })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("needs explicit permission and a reason to approve a blocked title", async () => {
    const t = testDeps()
    await addApprovedRecord(TITLES.usr_ayesha!)
    const { researchId } = await accepted(t)
    await expect(
      approveTitle(t.deps, farah, { researchId })
    ).rejects.toMatchObject({ code: "VALIDATION" })
    await expect(
      approveTitle(t.deps, farah, {
        researchId,
        allowBlocked: true,
        permissionReason: "short",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
    await approveTitle(t.deps, farah, {
      researchId,
      allowBlocked: true,
      permissionReason:
        "Different population and setting: cardiac nurses at PIC, not general wards.",
    })
    const [r] = await testDb()
      .select()
      .from(research)
      .where(eq(research.id, researchId))
    expect(r?.permission).toMatchObject({ by: "usr_farah", score: 100 })
  })

  it("decline sends the research back to draft with the reason emailed", async () => {
    const t = testDeps()
    const { researchId, requestId } = await sentResearch(t)
    await declineRequest(
      t.deps,
      farah,
      requestId,
      "My places for this year are taken by a cardiac group."
    )
    expect(await stageOf(researchId)).toBe("draft")
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 20,
    })
    expect(t.mailer.outbox.at(-1)?.text).toContain("My places for this year")
  })

  it("asks for a revision, and rejects", async () => {
    const t = testDeps()
    const { researchId } = await accepted(t)
    await askRevision(t.deps, farah, {
      researchId,
      note: "Name the hospitals and the age range.",
    })
    expect(await stageOf(researchId)).toBe("revision")
    await expect(
      rejectTitle(t.deps, farah, {
        researchId,
        note: "This repeats work already done here.",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("takes the revised title back to the supervisor", async () => {
    const t = testDeps()
    const { researchId } = await accepted(t)
    await askRevision(t.deps, farah, {
      researchId,
      note: "Name the hospitals and the age range.",
    })
    const ayesha = viewerFor("usr_ayesha", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    await saveDraft(t.deps, ayesha, {
      researchId,
      title: `${TITLES.usr_ayesha} aged 25 to 45 at LRH and KTH`,
      keywords,
      abstract,
    })
    await resendAfterRevision(t.deps, ayesha, researchId)
    const [r] = await testDb()
      .select()
      .from(research)
      .where(eq(research.id, researchId))
    expect(r).toMatchObject({ stage: "accepted", revisionNote: null })
    const [check] = await testDb()
      .select({ title: similarityChecks.titleChecked })
      .from(similarityChecks)
      .where(eq(similarityChecks.id, r!.latestCheckId!))
    expect(check?.title).toContain("LRH and KTH")
  })

  it("rejects an accepted title", async () => {
    const t = testDeps()
    const { researchId } = await accepted(t)
    await rejectTitle(t.deps, farah, {
      researchId,
      note: "This repeats work already done here.",
    })
    expect(await stageOf(researchId)).toBe("rejected")
  })

  it("lists pending requests oldest first, then decided ones", async () => {
    const t = testDeps()
    const a = await sentResearch(t, "usr_s1")
    await sentResearch(t, "usr_s2")
    const pending = await requestsInbox(t.deps, farah, { status: "pending" })
    expect(pending.map((p) => p.student.name)).toEqual(["usr_s1", "usr_s2"])
    expect(pending[0]).toMatchObject({
      researchId: a.researchId,
      band: "original",
    })
    await declineRequest(
      t.deps,
      farah,
      a.requestId,
      "I could not confirm you are my student."
    )
    const decided = await requestsInbox(t.deps, farah, { status: "decided" })
    expect(decided).toHaveLength(1)
  })

  it("shows the request detail with the students to confirm", async () => {
    const t = testDeps()
    const { requestId } = await sentResearch(t)
    const d = await requestDetail(t.deps, farah, requestId)
    expect(d.members).toMatchObject([
      {
        id: "usr_ayesha",
        name: "usr_ayesha",
        lead: true,
        enrollmentNo: "ENR-USR_AYESHA",
        confirmedAt: null,
      },
    ])
    expect(d.student.enrollmentNo).toBe("ENR-USR_AYESHA")
    expect(d.check?.band).toBe("original")
    expect(d.request.status).toBe("pending")
  })

  it("two approvals at once never share a Research ID", async () => {
    const t = testDeps()
    const a = await accepted(t, "usr_s1")
    const b = await accepted(t, "usr_s2")
    await Promise.all([
      approveTitle(t.deps, farah, { researchId: a.researchId }),
      approveTitle(t.deps, farah, { researchId: b.researchId }),
    ])
    const codes = (
      await testDb().select({ c: research.researchCode }).from(research)
    ).map((r) => r.c)
    expect(new Set(codes).size).toBe(2)
  })
})
