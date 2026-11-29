import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { eq, sql } from "drizzle-orm"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { jobsOutbox } from "@/server/db/schema.server"
import {
  drainPendingJobs,
  enqueueJob,
  registerJobHandler,
  runJob,
} from "@/server/jobs/jobs.server"
import { memoryMailer } from "@/server/mail/memory-mailer.server"
import type { Ports } from "@/server/ports.server"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["jobs_outbox"]))

const drain = (ports: Partial<Ports>) =>
  drainPendingJobs(testDb(), ports as Ports, { olderThanMs: 0, limit: 10 })

describe("jobs", () => {
  it("runs an email job once and marks it done", async () => {
    const mailer = memoryMailer()
    await enqueueJob(testDb(), "email", {
      to: "a@example.com",
      subject: "Hi",
      text: "Body",
    })
    await drain({ mailer })
    await drain({ mailer })
    expect(mailer.outbox).toEqual([
      { to: "a@example.com", subject: "Hi", text: "Body" },
    ])
    const [row] = await testDb().select().from(jobsOutbox)
    expect(row?.doneAt).not.toBeNull()
  })

  it("records the error and keeps the job pending when a handler throws", async () => {
    registerJobHandler("expire_invitations", () => {
      throw new Error("boom")
    })
    await enqueueJob(testDb(), "expire_invitations", {})
    await drain({})
    const [row] = await testDb().select().from(jobsOutbox)
    expect(row).toMatchObject({ attempts: 1, lastError: "boom", doneAt: null })
  })

  it("rolls back a failed handler's writes but still counts the attempt", async () => {
    registerJobHandler("archive_embed_batch", async (_p, { db }) => {
      await db
        .update(jobsOutbox)
        .set({ kind: "tampered" })
        .where(eq(jobsOutbox.kind, "archive_embed_batch"))
      await db.execute(sql`select 1/0`)
    })
    await enqueueJob(testDb(), "archive_embed_batch", {})
    await drain({})
    const [row] = await testDb().select().from(jobsOutbox)
    expect(row).toMatchObject({ kind: "archive_embed_batch", attempts: 1 })
    expect(row?.lastError).toMatch(/division by zero/)
  })

  it("runs one job by id from the queue", async () => {
    const mailer = memoryMailer()
    const id = await enqueueJob(testDb(), "email", {
      to: "b@example.com",
      subject: "S",
      text: "T",
    })
    await runJob(testDb(), { mailer } as unknown as Ports, id)
    await runJob(testDb(), { mailer } as unknown as Ports, id)
    expect(mailer.outbox).toHaveLength(1)
  })
})
