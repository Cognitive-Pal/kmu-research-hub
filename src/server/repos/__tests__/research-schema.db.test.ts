import { eq, sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { seedInstitute, seedStudent } from "@/server/__tests__/seed"
import { research } from "@/server/db/schema.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "research_events",
    "similarity_checks",
    "supervision_confirmations",
    "supervision_requests",
    "research",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  await seedInstitute(testDb())
  await seedStudent(testDb(), "usr_ayesha")
})

const draft = (id: string, lead: string) => ({
  id,
  source: "submitted" as const,
  instituteId: "ins_ipmr",
  programId: "prg_dpt",
  leadStudentId: lead,
  title: "Core stability in nurses with low back pain",
  titleNorm: "core stability nurses low back pain",
  keywords: ["low back pain", "nurses", "core"],
  abstract: "x".repeat(60),
  stage: "draft" as const,
  version: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
})

describe("research schema", () => {
  it("allows one active research per lead student", async () => {
    await testDb().insert(research).values(draft("res_1", "usr_ayesha"))
    await expect(
      testDb().insert(research).values(draft("res_2", "usr_ayesha"))
    ).rejects.toThrow()
    await testDb()
      .update(research)
      .set({ stage: "withdrawn" })
      .where(eq(research.id, "res_1"))
    await testDb().insert(research).values(draft("res_2", "usr_ayesha"))
  })

  it("keeps checks and research events append-only", async () => {
    const at = new Date()
    // Drizzle wraps the driver error; the trigger's message is on `cause`.
    const appendOnly = {
      cause: expect.objectContaining({
        message: expect.stringMatching(/append-only/),
      }),
    }
    await testDb().execute(
      sql`insert into similarity_checks (id, user_id, title_checked, keywords_checked, overall, band, matches, rules_version, created_at)
          values ('chk_1', 'u', 't', '{}', 10, 'original', '[]', 1, ${at})`
    )
    await expect(
      testDb().execute(sql`update similarity_checks set overall = 0`)
    ).rejects.toMatchObject(appendOnly)
    await testDb().insert(research).values(draft("res_x", "usr_ayesha"))
    await testDb().execute(
      sql`insert into research_events (id, research_id, actor_id, kind, created_at)
          values ('evt_1', 'res_x', 'u', 'created', ${at})`
    )
    await expect(
      testDb().execute(sql`delete from research_events`)
    ).rejects.toMatchObject(appendOnly)
  })
})
