import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { karachiYear } from "@/domain/dates"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import {
  institutes,
  programs,
  research,
  researchEvents,
  students,
  supervisionRequests,
} from "@/server/db/schema.server"
import {
  newResearchOptions,
  researchView,
  saveDraft,
  sendToSupervisor,
  supervisorOptions,
  withdrawRequest,
} from "@/server/services/research.server"
import { issueResearchId } from "@/server/services/research-id.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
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

const ayesha = viewerFor("usr_ayesha", [
  { role: "student", instituteId: "ins_ipmr" },
])
const idea = {
  title:
    "Effect of core stabilization exercise on chronic low back pain in night-shift nurses",
  keywords: ["low back pain", "nurses", "core stability"],
  abstract:
    "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy over eight weeks.",
}

describe("drafts and sending", () => {
  it("saves a draft and sends it to a supervisor with an email and an embedding job", async () => {
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    await sendToSupervisor(t.deps, ayesha, {
      researchId,
      supervisorId: "usr_farah",
    })
    const [r] = await testDb()
      .select()
      .from(research)
      .where(eq(research.id, researchId))
    expect(r?.stage).toBe("awaiting_supervisor")
    expect(r?.latestCheckId).toBeTruthy()
    // Listed in the library as unverified, under this year.
    expect(r?.year).toBe(karachiYear(new Date()))
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    expect(t.mailer.outbox[0]?.to).toBe("usr_farah@example.com")
    const [after] = await testDb()
      .select({ e: research.embedding })
      .from(research)
      .where(eq(research.id, researchId))
    expect(after?.e).toHaveLength(1024)
    const kinds = (
      await testDb()
        .select({ k: researchEvents.kind })
        .from(researchEvents)
        .where(eq(researchEvents.researchId, researchId))
    ).map((e) => e.k)
    expect(kinds).toEqual(expect.arrayContaining(["created", "sent"]))
  })

  it("refuses to send before the student has entered academic details", async () => {
    await seedStudent(testDb(), "usr_hamza", { detailsDone: false })
    const t = testDeps()
    const hamza = viewerFor("usr_hamza", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    const { researchId } = await saveDraft(t.deps, hamza, idea)
    await expect(
      sendToSupervisor(t.deps, hamza, { researchId, supervisorId: "usr_farah" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("says why a student cannot send yet: missing details or an institute that has not joined", async () => {
    const t = testDeps()
    expect((await newResearchOptions(t.deps, ayesha)).blocker).toBeNull()

    await seedStudent(testDb(), "usr_hamza", { detailsDone: false })
    const hamza = viewerFor("usr_hamza", [
      { role: "student", instituteId: null },
    ])
    expect((await newResearchOptions(t.deps, hamza)).blocker).toBe("details")

    // Details saved with an institute outside Research Hub ("Other").
    await testDb()
      .update(students)
      .set({
        instituteId: null,
        otherInstituteName: "Nowshera Medical College",
      })
      .where(eq(students.userId, "usr_ayesha"))
    expect((await newResearchOptions(t.deps, ayesha)).blocker).toBe("institute")
  })

  it("refuses a supervisor whose places are full", async () => {
    await seedSupervisor(testDb(), "usr_full", { places: 0 })
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    await expect(
      sendToSupervisor(t.deps, ayesha, { researchId, supervisorId: "usr_full" })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("refuses a supervisor of another institute", async () => {
    await seedInstitute(testDb(), { id: "ins_pic", code: "PIC" })
    await seedSupervisor(testDb(), "usr_pic", { instituteId: "ins_pic" })
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    await expect(
      sendToSupervisor(t.deps, ayesha, { researchId, supervisorId: "usr_pic" })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("refuses another student's research", async () => {
    await seedStudent(testDb(), "usr_bilal")
    const bilal = viewerFor("usr_bilal", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    const t = testDeps()
    const { researchId, version } = await saveDraft(t.deps, ayesha, idea)
    await expect(
      saveDraft(t.deps, bilal, {
        ...idea,
        researchId,
        expectedVersion: version,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("refuses a stale version", async () => {
    const t = testDeps()
    const { researchId, version } = await saveDraft(t.deps, ayesha, idea)
    await saveDraft(t.deps, ayesha, {
      ...idea,
      researchId,
      expectedVersion: version,
      title: idea.title + " a",
    })
    await expect(
      saveDraft(t.deps, ayesha, {
        ...idea,
        researchId,
        expectedVersion: version,
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("needs only a title, and refuses too many keywords", async () => {
    const t = testDeps()
    await expect(
      saveDraft(t.deps, ayesha, {
        ...idea,
        keywords: Array.from({ length: 7 }, (_, i) => `keyword ${i}`),
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
    const { researchId } = await saveDraft(t.deps, ayesha, {
      title: idea.title,
      keywords: [],
      abstract: "",
    })
    const v = await researchView(t.deps, ayesha, researchId)
    expect(v.research).toMatchObject({ keywords: [], abstract: "" })
  })

  it("sends with the program the student has now, not the one at the first draft", async () => {
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    // Drafted while the student's program was not a listed one.
    await testDb()
      .update(research)
      .set({ programId: null })
      .where(eq(research.id, researchId))
    await sendToSupervisor(t.deps, ayesha, {
      researchId,
      supervisorId: "usr_farah",
    })
    const [r] = await testDb()
      .select({ programId: research.programId })
      .from(research)
      .where(eq(research.id, researchId))
    expect(r?.programId).toBe("prg_dpt")
  })

  it("withdraws a pending request back to draft", async () => {
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    const { requestId } = await sendToSupervisor(t.deps, ayesha, {
      researchId,
      supervisorId: "usr_farah",
    })
    await withdrawRequest(t.deps, ayesha, researchId)
    const [r] = await testDb()
      .select({ stage: research.stage })
      .from(research)
      .where(eq(research.id, researchId))
    const [q] = await testDb()
      .select({ status: supervisionRequests.status })
      .from(supervisionRequests)
      .where(eq(supervisionRequests.id, requestId))
    expect(r?.stage).toBe("draft")
    expect(q?.status).toBe("withdrawn")
  })

  it("lists the institute's supervisors with places left", async () => {
    await seedSupervisor(testDb(), "usr_full", { places: 0 })
    const list = await supervisorOptions(testDeps().deps, ayesha)
    expect(list.map((s) => [s.userId, s.placesLeft, s.full])).toEqual([
      ["usr_farah", 8, false],
      ["usr_full", 0, true],
    ])
  })
})

describe("issueResearchId", () => {
  it("numbers per program and year, and locks the codes", async () => {
    const at = new Date("2026-11-28T06:00:00Z")
    const ids = await testDb().transaction(async (tx) => [
      await issueResearchId(
        tx,
        { id: "r1", instituteId: "ins_ipmr", programId: "prg_dpt" },
        at
      ),
      await issueResearchId(
        tx,
        { id: "r2", instituteId: "ins_ipmr", programId: "prg_dpt" },
        at
      ),
    ])
    expect(ids).toEqual(["IPMR-DPT-2026-001", "IPMR-DPT-2026-002"])
    const [i] = await testDb().select().from(institutes)
    const [p] = await testDb().select().from(programs)
    expect(i?.codeLockedAt).not.toBeNull()
    expect(p?.codeLockedAt).not.toBeNull()
  })
})
