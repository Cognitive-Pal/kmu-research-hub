import { sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog, institutes, programs } from "@/server/db/schema.server"
import { getMemberships, upsertProfile } from "@/server/repos/people.server"
import { getRules } from "@/server/repos/rules.server"
import { writeAudit } from "@/server/repos/audit.server"
import { newId } from "@/domain/ids"

afterAll(closeTestDb)
beforeEach(() =>
  resetTestDb([
    "audit_log",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
)

const now = () => new Date()

describe("core schema", () => {
  it("rejects a second institute with the same code", async () => {
    const row = {
      name: "IPMR",
      code: "IPMR",
      status: "constituent" as const,
      city: "Peshawar",
      stage: "live" as const,
      createdAt: now(),
      updatedAt: now(),
    }
    await testDb()
      .insert(institutes)
      .values({ id: newId("ins"), ...row })
    await expect(
      testDb()
        .insert(institutes)
        .values({ id: newId("ins"), ...row })
    ).rejects.toThrow()
  })

  it("allows the same program code in two institutes but not twice in one", async () => {
    const a = newId("ins"),
      b = newId("ins")
    for (const [id, code] of [
      [a, "IPMR"],
      [b, "PIC"],
    ] as const)
      await testDb().insert(institutes).values({
        id,
        name: code,
        code,
        status: "constituent",
        city: "Peshawar",
        stage: "live",
        createdAt: now(),
        updatedAt: now(),
      })
    const p = (instituteId: string) => ({
      id: newId("prg"),
      instituteId,
      code: "MSPT",
      name: "MS Physical Therapy",
      level: "ms_mphil" as const,
      createdAt: now(),
      updatedAt: now(),
    })
    await testDb().insert(programs).values(p(a))
    await testDb().insert(programs).values(p(b))
    await expect(testDb().insert(programs).values(p(a))).rejects.toThrow()
  })

  it("keeps the audit log append-only", async () => {
    await writeAudit(testDb(), {
      actorId: null,
      action: "test.created",
      subjectType: "test",
      subjectId: "x",
    })
    // Drizzle wraps the driver error; the trigger's message is on `cause`.
    const appendOnly = {
      cause: expect.objectContaining({
        message: expect.stringMatching(/append-only/),
      }),
    }
    await expect(
      testDb().execute(sql`update audit_log set action = 'changed'`)
    ).rejects.toMatchObject(appendOnly)
    await expect(
      testDb().execute(sql`delete from audit_log`)
    ).rejects.toMatchObject(appendOnly)
    expect((await testDb().select().from(auditLog)).length).toBe(1)
  })

  it("returns a user's memberships", async () => {
    await upsertProfile(testDb(), {
      id: "usr_1",
      fullName: "Kashif Mehmood",
      email: "kashif@example.com",
      addedVia: "self",
    })
    await testDb().execute(
      sql`insert into memberships (id, user_id, role, institute_id, status, created_at) values ('mem_1','usr_1','kmu_admin',null,'active',now())`
    )
    expect(await getMemberships(testDb(), "usr_1")).toEqual([
      { role: "kmu_admin", instituteId: null, status: "active" },
    ])
  })

  it("seeds the default university rules", async () => {
    const rules = await getRules(testDb())
    expect(rules).toMatchObject({
      warnAt: 50,
      blockAt: 80,
      maxStudents: 20,
      maxCoSupervisors: 1,
      keywordsMin: 3,
      keywordsMax: 6,
    })
  })
})
