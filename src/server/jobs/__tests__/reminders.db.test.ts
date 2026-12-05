import { sql } from "drizzle-orm"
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
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { runHourlyTasks } from "@/server/jobs/hourly.server"
import { instituteOverview } from "@/server/services/overview.server"
import { saveDraft, sendToSupervisor } from "@/server/services/research.server"
import { supervisorsList } from "@/server/services/staff.server"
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
  await seedInstituteAdmin(testDb(), "usr_kashif")
  await seedStudent(testDb(), "usr_ayesha")
  await seedSupervisor(testDb(), "usr_farah")
})

const ayesha = viewerFor("usr_ayesha", [
  { role: "student", instituteId: "ins_ipmr" },
])

async function requestAged(days: number) {
  const t = testDeps()
  const { researchId } = await saveDraft(t.deps, ayesha, {
    title:
      "Effect of core stabilization exercise on chronic low back pain in night-shift nurses",
    keywords: ["low back pain", "nurses", "core stability"],
    abstract:
      "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy.",
  })
  await sendToSupervisor(t.deps, ayesha, {
    researchId,
    supervisorId: "usr_farah",
  })
  await testDb().execute(
    sql`update supervision_requests set created_at = ${new Date(Date.now() - days * 86_400_000)}`
  )
  return t
}

const remindersTo = (
  t: ReturnType<typeof testDeps>,
  to: string
): Array<{ subject: string; text: string }> =>
  t.mailer.outbox.filter((m) => m.to === to)

describe("runHourlyTasks", () => {
  it("reminds the institute admin once about a request waiting 8 days", async () => {
    const t = await requestAged(8)
    for (let run = 0; run < 2; run++) {
      await runHourlyTasks(testDb(), t.deps.ports)
      await drainPendingJobs(testDb(), t.deps.ports, {
        olderThanMs: 0,
        limit: 20,
      })
    }
    const mails = remindersTo(t, "usr_kashif@example.com")
    expect(mails).toHaveLength(1)
    expect(mails[0]?.text).toContain("usr_ayesha to usr_farah: 8 days")
  })

  it("says nothing about a request waiting 2 days", async () => {
    const t = await requestAged(2)
    await runHourlyTasks(testDb(), t.deps.ports)
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 20,
    })
    expect(remindersTo(t, "usr_kashif@example.com")).toHaveLength(0)
  })
})

describe("institute overview", () => {
  const kashif = viewerFor("usr_kashif", [
    { role: "institute_admin", instituteId: "ins_ipmr" },
  ])

  it("shows old requests, silent supervisors and research by stage", async () => {
    const t = await requestAged(8)
    const o = await instituteOverview(t.deps, kashif, "ins_ipmr")
    expect(o.staleRequests).toEqual([
      { studentName: "usr_ayesha", supervisorName: "usr_farah", days: 8 },
    ])
    expect(o.silentSupervisors).toEqual([{ name: "usr_farah", waiting: 1 }])
    expect(o.byStage).toMatchObject({ awaiting_supervisor: 1 })
    const [row] = await supervisorsList(t.deps, kashif, {
      instituteId: "ins_ipmr",
    })
    expect(row).toMatchObject({ waitingRequests: 1, oldestWaitingDays: 8 })
  })

  it("refuses another institute's admin", async () => {
    const pic = viewerFor("usr_kashif", [
      { role: "institute_admin", instituteId: "ins_pic" },
    ])
    await expect(
      instituteOverview(testDeps().deps, pic, "ins_ipmr")
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
