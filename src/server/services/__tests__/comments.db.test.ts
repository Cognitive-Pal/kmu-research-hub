import { sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { updateResearch } from "@/server/repos/research.server"
import { addComment, researchTimeline } from "@/server/services/comments.server"
import { saveDraft } from "@/server/services/research.server"
import {
  inviteCoAuthors,
  respondToInvitation,
} from "@/server/services/team.server"
import "@/server/jobs/register-all.server"

afterAll(closeTestDb)
let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "comment_notifications",
    "research_comments",
    "research_members",
    "research_events",
    "research",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "jobs_outbox",
  ])
  await seedInstitute(testDb())
  for (const id of ["usr_ayesha", "usr_usman", "usr_sana"])
    await seedStudent(testDb(), id)
  await seedSupervisor(testDb(), "usr_farah")
  t = testDeps()
})

const student = (id: string) =>
  viewerFor(id, [{ role: "student", instituteId: "ins_ipmr" }])
const ayesha = student("usr_ayesha")
const usman = student("usr_usman")
const farah = viewerFor("usr_farah", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])
const idea = {
  title: "Core stability training for chronic low back pain in nurses",
  keywords: ["low back pain", "nurses", "core stability"],
  abstract:
    "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy.",
}

/** Ayesha's draft with usman joined, sana invited and Dr. Farah as supervisor. */
async function team() {
  const { researchId } = await saveDraft(t.deps, ayesha, idea)
  await inviteCoAuthors(t.deps, ayesha, {
    researchId,
    numbers: ["ENR-USR_USMAN", "ENR-USR_SANA"],
  })
  const [inv] = await testDb()
    .execute<{ id: string }>(
      sql`select id from research_members where user_id = 'usr_usman'`
    )
    .then((r) => r.rows)
  await respondToInvitation(t.deps, usman, {
    memberId: inv!.id,
    answer: "join",
  })
  await updateResearch(testDb(), researchId, { supervisorId: "usr_farah" })
  await drainPendingJobs(testDb(), t.deps.ports, { olderThanMs: 0, limit: 50 })
  t.mailer.outbox.length = 0
  return researchId
}

describe("comments", () => {
  it("lets joined members and the supervisor comment, not invited students", async () => {
    const id = await team()
    await addComment(t.deps, usman, {
      researchId: id,
      body: "I can take the PIC wards.",
    })
    await addComment(t.deps, farah, {
      researchId: id,
      body: "Add a sample size.",
    })
    await expect(
      addComment(t.deps, student("usr_sana"), { researchId: id, body: "Hello" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(
      addComment(t.deps, usman, { researchId: id, body: "   " })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("never lets a comment change", async () => {
    const id = await team()
    await addComment(t.deps, usman, {
      researchId: id,
      body: "Fisrt draft looks good.",
    })
    await expect(
      testDb().execute(
        sql`update research_comments set body = 'First draft looks good.'`
      )
    ).rejects.toMatchObject({
      cause: expect.objectContaining({
        message: expect.stringMatching(/append-only/),
      }),
    })
  })

  it("emails the others at most once an hour per research", async () => {
    const id = await team()
    await addComment(t.deps, usman, { researchId: id, body: "First thought." })
    await addComment(t.deps, usman, { researchId: id, body: "Second thought." })
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 50,
    })
    expect(t.mailer.outbox.map((m) => m.to).sort()).toEqual([
      "usr_ayesha@example.com",
      "usr_farah@example.com",
    ])
  })
})

describe("researchTimeline", () => {
  it("merges events and comments in order, with before and after for edits", async () => {
    const id = await team()
    await addComment(t.deps, farah, {
      researchId: id,
      body: "Narrow the title to night shifts.",
    })
    await saveDraft(t.deps, ayesha, {
      ...idea,
      researchId: id,
      title: "Core stability training for low back pain in night-shift nurses",
    })
    const items = await researchTimeline(t.deps, usman, id)
    expect(items.map((i) => i.kind)).toEqual([
      "created",
      "co_author_invited",
      "co_author_invited",
      "co_author_joined",
      "comment",
      "edited",
    ])
    expect(items[4]).toMatchObject({
      who: "usr_farah",
      role: "Main supervisor",
      text: "Narrow the title to night shifts.",
    })
    expect(items[5]?.fields).toEqual([
      {
        field: "title",
        before: idea.title,
        after:
          "Core stability training for low back pain in night-shift nurses",
      },
    ])
    await expect(
      researchTimeline(t.deps, student("usr_sana"), id)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
