import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog, jobsOutbox } from "@/server/db/schema.server"
import {
  alertOpsAboutDeadJobs,
  recordDeadLetters,
} from "@/server/jobs/dead-letter.server"
import { drainPendingJobs, enqueueJob } from "@/server/jobs/jobs.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Ports } from "@/server/ports.server"

const OPS = "ops@example.com"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["audit_log", "jobs_outbox"]))

const alert = (ports: Ports) => alertOpsAboutDeadJobs(testDb(), ports, OPS)

describe("dead-job alerts", () => {
  it("sends nothing when no job gave up", async () => {
    const t = testDeps()
    await alert(t.deps.ports)
    expect(t.mailer.outbox).toEqual([])
  })

  it("reports on each run only the jobs that gave up since the last alert", async () => {
    const t = testDeps()
    await recordDeadLetters(testDb(), ["job_1", "job_2"])
    await alert(t.deps.ports)
    await alert(t.deps.ports)
    expect(t.mailer.outbox).toHaveLength(1)
    expect(t.mailer.outbox[0]).toMatchObject({
      to: OPS,
      subject: "Research Hub: 2 automatic tasks failed",
    })

    // The next hourly run can start a moment under an hour later, so there is no time limit here.
    await recordDeadLetters(testDb(), ["job_3"])
    await alert(t.deps.ports)
    expect(t.mailer.outbox).toHaveLength(2)
    expect(t.mailer.outbox[1]).toMatchObject({
      subject: "Research Hub: 1 automatic task failed",
    })
  })

  it("tries again on the next run when the alert email fails", async () => {
    const t = testDeps()
    const broken = {
      ...t.deps.ports,
      mailer: {
        send: () => Promise.reject(new Error("mail server down")),
      },
    }
    await recordDeadLetters(testDb(), ["job_1"])
    await expect(alert(broken)).rejects.toThrow("mail server down")
    await alert(t.deps.ports)
    expect(t.mailer.outbox).toHaveLength(1)
  })

  it("records a job as given up once, on its last failed attempt", async () => {
    const t = testDeps()
    const broken = {
      ...t.deps.ports,
      mailer: {
        send: () => Promise.reject(new Error("mail server down")),
      },
    }
    const id = await enqueueJob(testDb(), "email", {
      to: "a@example.com",
      subject: "S",
      text: "T",
    })
    await testDb()
      .update(jobsOutbox)
      .set({ attempts: 6 })
      .where(eq(jobsOutbox.id, id))
    const drain = () =>
      drainPendingJobs(testDb(), broken, { olderThanMs: 0, limit: 10 })
    const gaveUp = () =>
      testDb()
        .select({ subjectId: auditLog.subjectId })
        .from(auditLog)
        .where(eq(auditLog.action, "job.dead_lettered"))

    await drain()
    expect(await gaveUp()).toEqual([])
    await drain()
    await drain()
    expect(await gaveUp()).toEqual([{ subjectId: id }])
  })
})
