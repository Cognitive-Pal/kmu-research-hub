import { eq, inArray, sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedInstituteAdmin,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import { programs, researchMembers, students } from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { expireInvitations } from "@/server/jobs/team.jobs.server"
import { saveDraft, sendToSupervisor } from "@/server/services/research.server"
import { readRules, updateRules } from "@/server/services/rules.server"
import {
  acceptRequest,
  confirmStudent,
  requestsInbox,
} from "@/server/services/supervision.server"
import {
  approveCrossInstitute,
  crossInstituteApprovals,
  inviteCoAuthors,
  myInvitations,
  removeMember,
  respondToInvitation,
  searchCoAuthors,
  teamView,
} from "@/server/services/team.server"
import type { Membership } from "@/domain/authz"
import "@/server/jobs/register-all.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "research_members",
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
  await seedInstitute(testDb(), { id: "ins_pic", code: "PIC" })
  await seedInstitute(testDb(), { id: "ins_kcd", code: "KCD" })
  for (const id of ["usr_ayesha", "usr_usman", "usr_sana", "usr_hamza"])
    await seedStudent(testDb(), id)
  for (const id of ["usr_zara", "usr_omar"])
    await seedStudent(testDb(), id, { instituteId: "ins_pic" })
  await seedSupervisor(testDb(), "usr_farah")
  await seedInstituteAdmin(testDb(), "usr_ipmr_admin")
  await seedInstituteAdmin(testDb(), "usr_pic_admin", {
    instituteId: "ins_pic",
  })
  await seedInstituteAdmin(testDb(), "usr_kcd_admin", {
    instituteId: "ins_kcd",
  })
})

const as = (userId: string, role: Membership["role"], instituteId: string) =>
  viewerFor(userId, [{ role, instituteId }])
const student = (id: string, inst = "ins_ipmr") => as(id, "student", inst)
const ayesha = student("usr_ayesha")
const farah = as("usr_farah", "supervisor", "ins_ipmr")
const ipmrAdmin = as("usr_ipmr_admin", "institute_admin", "ins_ipmr")
const picAdmin = as("usr_pic_admin", "institute_admin", "ins_pic")
const kcdAdmin = as("usr_kcd_admin", "institute_admin", "ins_kcd")
const no = (userId: string) => `ENR-${userId}`

const idea = {
  title: "Core stability training for chronic low back pain in nurses",
  keywords: ["low back pain", "nurses", "core stability"],
  abstract:
    "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy.",
}

async function draft(t = testDeps()) {
  const { researchId } = await saveDraft(t.deps, ayesha, idea)
  return researchId
}

const memberOf = async (researchId: string, userId: string) => {
  const rows = await testDb()
    .select()
    .from(researchMembers)
    .where(eq(researchMembers.researchId, researchId))
  return rows.filter((m) => m.userId === userId).at(-1)
}

const drain = (t: ReturnType<typeof testDeps>) =>
  drainPendingJobs(testDb(), t.deps.ports, { olderThanMs: 0, limit: 50 })

async function respond(
  t: ReturnType<typeof testDeps>,
  researchId: string,
  userId: string,
  answer: "join" | "decline",
  inst = "ins_ipmr"
) {
  const m = await memberOf(researchId, userId)
  await respondToInvitation(t.deps, student(userId, inst), {
    memberId: m!.id,
    answer,
  })
}

describe("inviting co-authors", () => {
  it("finds students by registration number, the closest first", async () => {
    const t = testDeps()
    await testDb().execute(
      sql`update students set registration_no = case user_id
        when 'usr_usman' then 'KMU/2021/04781'
        when 'usr_zara' then 'KMU/2021/04782'
        when 'usr_sana' then 'XYZ/1999/33333' else registration_no end`
    )
    const found = await searchCoAuthors(t.deps, ayesha, {
      query: "kmu 2021 04781",
    })
    expect(found.slice(0, 2).map((s) => [s.userId, s.result])).toEqual([
      ["usr_usman", "ready"],
      ["usr_zara", "cross_institute"],
    ])
    expect(found.map((s) => s.userId)).not.toContain("usr_sana")
    expect(found[0]?.number).toBe("KMU/2021/04781")
  })

  it("finds a student by their full CNIC only, and never sends it back", async () => {
    const t = testDeps()
    await testDb().execute(
      sql`update profiles set cnic = case id
        when 'usr_ayesha' then '1730112345670'
        when 'usr_hamza' then '1730112345671' else cnic end`
    )
    const search = (query: string) => searchCoAuthors(t.deps, ayesha, { query })
    const found = await search("17301-1234567-1")
    expect(found.map((s) => s.userId)).toEqual(["usr_hamza"])
    expect(JSON.stringify(found)).not.toContain("17301")
    // A part of the number, or one wrong digit, finds nobody.
    expect(await search("17301-1234567")).toEqual([])
    expect(await search("17301-1234567-2")).toEqual([])
    // The lead's own number does not find the lead.
    expect(await search("17301-1234567-0")).toEqual([])
  })

  it("is only for students", async () => {
    await expect(
      searchCoAuthors(testDeps().deps, ipmrAdmin, { query: "KMU/2021" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("invites, and a decline frees the place again", async () => {
    const t = testDeps()
    const id = await draft(t)
    const userIds = ["usr_usman", "usr_sana", "usr_hamza"]
    const r = await inviteCoAuthors(t.deps, ayesha, { researchId: id, userIds })
    expect(r).toEqual({ invited: 3, awaitingAdmins: 0 })
    await drain(t)
    expect(t.mailer.outbox.map((m) => m.to).sort()).toEqual([
      "usr_hamza@example.com",
      "usr_sana@example.com",
      "usr_usman@example.com",
    ])
    const [inv] = await myInvitations(t.deps, student("usr_usman"))
    expect(inv).toMatchObject({ title: idea.title, teamSize: 1 })

    await respond(t, id, "usr_usman", "join")
    await respond(t, id, "usr_sana", "decline")
    expect((await memberOf(id, "usr_usman"))?.status).toBe("joined")
    // Lead, usman (joined) and hamza (invited) hold places; sana's is free again.
    expect((await teamView(t.deps, ayesha, id)).placesUsed).toBe(3)
    const [sana] = await searchCoAuthors(t.deps, ayesha, {
      researchId: id,
      query: "KMU/usr_sana",
    })
    expect(sana).toMatchObject({ userId: "usr_sana", result: "ready" })
    await drain(t)
    expect(
      t.mailer.outbox.filter((m) => m.to === "usr_ayesha@example.com")
    ).toHaveLength(2)
  })

  it("shows the team page to members only", async () => {
    const t = testDeps()
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_usman", "usr_sana"],
    })
    await respond(t, id, "usr_sana", "decline")
    const v = await teamView(t.deps, ayesha, id)
    expect(v).toMatchObject({
      canManage: true,
      placesUsed: 2,
      openInvitations: 1,
    })
    expect(v.members.map((m) => [m.name, m.status, m.you])).toEqual([
      ["usr_ayesha", "joined", true],
      ["usr_usman", "invited", false],
      ["usr_sana", "declined", false],
    ])
    await expect(
      teamView(t.deps, student("usr_usman"), id)
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })

  it("stops at the team limit", async () => {
    const t = testDeps()
    const kmu = as("usr_kmu", "kmu_admin", "ins_ipmr")
    const setMax = async (maxStudents: number) =>
      updateRules(t.deps, kmu, {
        patch: { maxStudents },
        note: "Team size for the team limit test.",
        expectedVersion: (await readRules(t.deps)).version,
      })
    await setMax(3)
    try {
      const id = await draft(t)
      const r = await inviteCoAuthors(t.deps, ayesha, {
        researchId: id,
        userIds: ["usr_usman", "usr_sana", "usr_hamza"],
      })
      expect(r.invited).toBe(2)
      expect(await memberOf(id, "usr_hamza")).toBeUndefined()
    } finally {
      await setMax(20)
    }
  })

  it("lets only the lead invite, and only the invited student answer", async () => {
    const t = testDeps()
    const id = await draft(t)
    await expect(
      inviteCoAuthors(t.deps, student("usr_usman"), {
        researchId: id,
        userIds: ["usr_sana"],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_usman"],
    })
    const m = await memberOf(id, "usr_usman")
    await expect(
      respondToInvitation(t.deps, student("usr_sana"), {
        memberId: m!.id,
        answer: "join",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("refuses a join from a student already in another active research", async () => {
    const t = testDeps()
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_usman"],
    })
    // An open invitation does not stop usman from starting his own research.
    await saveDraft(t.deps, student("usr_usman"), idea)
    await expect(respond(t, id, "usr_usman", "join")).rejects.toMatchObject({
      code: "CONFLICT",
      message: "You are already in another active research.",
    })
  })

  it("expires an unanswered invitation and tells the lead", async () => {
    const t = testDeps()
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_usman"],
    })
    await testDb().execute(
      sql`update research_members set invited_at = now() - interval '8 days', expires_at = now() - interval '1 day' where status = 'invited'`
    )
    await expireInvitations(testDb(), new Date())
    await expireInvitations(testDb(), new Date())
    expect((await memberOf(id, "usr_usman"))?.status).toBe("expired")
    await drain(t)
    const toLead = t.mailer.outbox.filter(
      (m) => m.to === "usr_ayesha@example.com"
    )
    expect(toLead).toHaveLength(1)
    expect(toLead[0]?.text).toContain(
      "usr_usman's invitation expired. The place is free again."
    )
  })
})

describe("students from another institute", () => {
  it("waits for both institute admins before inviting", async () => {
    const t = testDeps()
    const id = await draft(t)
    const r = await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_zara"],
    })
    expect(r).toMatchObject({ invited: 0, awaitingAdmins: 1 })
    await drain(t)
    expect(t.mailer.outbox.map((m) => m.to).sort()).toEqual([
      "usr_ipmr_admin@example.com",
      "usr_pic_admin@example.com",
    ])

    const m = await memberOf(id, "usr_zara")
    const decide = (viewer: typeof picAdmin) =>
      approveCrossInstitute(t.deps, viewer, {
        memberId: m!.id,
        decision: "approve",
      })
    await expect(decide(kcdAdmin)).rejects.toMatchObject({ code: "FORBIDDEN" })
    await decide(picAdmin)
    expect((await memberOf(id, "usr_zara"))?.status).toBe("awaiting_admins")
    await decide(ipmrAdmin)
    const after = await memberOf(id, "usr_zara")
    expect(after?.status).toBe("invited")
    expect(after?.expiresAt).toBeTruthy()
    await drain(t)
    expect(t.mailer.outbox.at(-1)?.to).toBe("usr_zara@example.com")
    await respond(t, id, "usr_zara", "join", "ins_pic")
    expect((await memberOf(id, "usr_zara"))?.status).toBe("joined")
  })

  it("lists the waiting student for each admin until they decide", async () => {
    const t = testDeps()
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_zara"],
    })
    expect(
      await crossInstituteApprovals(t.deps, ipmrAdmin, "ins_ipmr")
    ).toMatchObject([
      { studentName: "usr_zara", home: true, otherSideAgreed: false },
    ])
    await approveCrossInstitute(t.deps, picAdmin, {
      memberId: (await memberOf(id, "usr_zara"))!.id,
      decision: "approve",
    })
    expect(await crossInstituteApprovals(t.deps, picAdmin, "ins_pic")).toEqual(
      []
    )
    expect(
      await crossInstituteApprovals(t.deps, ipmrAdmin, "ins_ipmr")
    ).toMatchObject([{ otherSideAgreed: true }])
    await expect(
      crossInstituteApprovals(t.deps, kcdAdmin, "ins_ipmr")
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })

  it("tells the lead when an admin refuses", async () => {
    const t = testDeps()
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_omar"],
    })
    const m = await memberOf(id, "usr_omar")
    await approveCrossInstitute(t.deps, ipmrAdmin, {
      memberId: m!.id,
      decision: "refuse",
      note: "Keep this team within IPMR.",
    })
    expect((await memberOf(id, "usr_omar"))?.status).toBe("declined")
    await drain(t)
    const last = t.mailer.outbox.at(-1)
    expect(last?.to).toBe("usr_ayesha@example.com")
    expect(last?.text).toContain("Keep this team within IPMR.")
  })
})

describe("sending a group", () => {
  it("waits for open invitations, then the supervisor confirms every member", async () => {
    const t = testDeps()
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_usman", "usr_sana"],
    })
    await respond(t, id, "usr_usman", "join")
    const send = () =>
      sendToSupervisor(t.deps, ayesha, {
        researchId: id,
        supervisorId: "usr_farah",
      })
    await expect(send()).rejects.toMatchObject({
      code: "VALIDATION",
      message:
        "Wait until every invitation is answered, or withdraw the open ones.",
    })
    await removeMember(t.deps, ayesha, {
      memberId: (await memberOf(id, "usr_sana"))!.id,
    })
    const { requestId } = await send()

    const confirm = (studentId: string) =>
      confirmStudent(t.deps, farah, { requestId, studentId })
    await expect(acceptRequest(t.deps, farah, requestId)).rejects.toMatchObject(
      { message: "Confirm every student first." }
    )
    await confirm("usr_ayesha")
    await expect(acceptRequest(t.deps, farah, requestId)).rejects.toMatchObject(
      { message: "Confirm every student first." }
    )
    await confirm("usr_usman")
    await acceptRequest(t.deps, farah, requestId)
    const confirmed = await testDb()
      .select({ id: students.userId, at: students.firstConfirmedAt })
      .from(students)
      .where(inArray(students.userId, ["usr_ayesha", "usr_usman"]))
    expect(confirmed.every((s) => s.at)).toBe(true)
  })

  it("shows the supervisor the group size and a mix of programs", async () => {
    const t = testDeps()
    const at = new Date()
    await testDb().insert(programs).values({
      id: "prg_mspt",
      instituteId: "ins_ipmr",
      code: "MSPT",
      name: "MS Physical Therapy",
      level: "ms_mphil",
      createdAt: at,
      updatedAt: at,
    })
    await testDb()
      .update(students)
      .set({ programId: "prg_mspt" })
      .where(eq(students.userId, "usr_hamza"))
    const id = await draft(t)
    await inviteCoAuthors(t.deps, ayesha, {
      researchId: id,
      userIds: ["usr_usman", "usr_hamza"],
    })
    await respond(t, id, "usr_usman", "join")
    await respond(t, id, "usr_hamza", "join")
    await sendToSupervisor(t.deps, ayesha, {
      researchId: id,
      supervisorId: "usr_farah",
    })
    const [row] = await requestsInbox(t.deps, farah, { status: "pending" })
    expect(row?.group).toMatchObject({
      size: 3,
      names: "usr_ayesha, usr_usman and usr_hamza",
      mixNote: {
        title: "This group mixes two programs",
        body: "usr_hamza is in MS Physical Therapy.",
      },
    })
  })
})
