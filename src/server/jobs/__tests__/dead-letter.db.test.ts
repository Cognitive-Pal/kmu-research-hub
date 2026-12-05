import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { handleDeadLetters } from "@/server/jobs/dead-letter.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["audit_log"]))

describe("dead-letter alerts", () => {
  it("emails the ops address at most once an hour, with the count", async () => {
    const t = testDeps()

    await handleDeadLetters(
      testDb(),
      t.deps.ports,
      ["job_1", "job_2"],
      "ops@example.com"
    )
    expect(t.mailer.outbox).toHaveLength(1)
    expect(t.mailer.outbox[0]).toMatchObject({
      to: "ops@example.com",
      subject: "Research Hub: 2 background job(s) gave up",
    })

    await handleDeadLetters(
      testDb(),
      t.deps.ports,
      ["job_3"],
      "ops@example.com"
    )
    expect(t.mailer.outbox).toHaveLength(1)
  })
})
