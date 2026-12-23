import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog, institutes, jobsOutbox } from "@/server/db/schema.server"
import { drainPendingJobs, registerJobHandler } from "@/server/jobs/jobs.server"
import {
  auditInstitutes,
  failedJobs,
  auditLog as listAudit,
  retryJob,
} from "@/server/services/ops.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"

afterAll(closeTestDb)

const kmu: Viewer = {
  userId: "usr_kmu",
  name: "Dr. Nadia Rehman",
  email: "n@example.com",
  memberships: [{ role: "kmu_admin", instituteId: null }],
  mustChangePassword: false,
  slipExpired: false,
}
const ipmrAdmin: Viewer = {
  ...kmu,
  userId: "usr_ipmr",
  memberships: [{ role: "institute_admin", instituteId: "ins_ipmr" }],
}

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb(["audit_log", "jobs_outbox", "profiles", "institutes"])
  t = testDeps()
})

async function audit(id: string, instituteId: string | null, at: Date) {
  await testDb().insert(auditLog).values({
    id,
    actorId: null,
    action: "supervisor.invitation_sent",
    subjectType: "profile",
    subjectId: "usr_x",
    instituteId,
    data: null,
    createdAt: at,
  })
}

describe("audit log", () => {
  it("shows an institute admin only their own institute", async () => {
    const at = new Date()
    await audit("aud_ipmr", "ins_ipmr", at)
    await audit("aud_pic", "ins_pic", at)
    await audit("aud_kmu", null, at)

    const mine = await listAudit(t.deps, ipmrAdmin, {})
    expect(mine.rows.map((r) => r.id)).toEqual(["aud_ipmr"])

    await expect(
      listAudit(t.deps, ipmrAdmin, { instituteId: "ins_pic" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })

    const all = await listAudit(t.deps, kmu, {})
    expect(all.rows).toHaveLength(3)
  })

  it("refuses people who are not admins", async () => {
    const student: Viewer = {
      ...kmu,
      memberships: [{ role: "student", instituteId: "ins_ipmr" }],
    }
    await expect(listAudit(t.deps, student, {})).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })

  it("pages newest first and stays stable when new rows arrive", async () => {
    const base = Date.UTC(2026, 11, 1)
    // 120 rows, two per millisecond so ties are broken by id.
    for (let i = 0; i < 120; i++)
      await audit(
        `aud_${String(i).padStart(3, "0")}`,
        "ins_ipmr",
        new Date(base + Math.floor(i / 2))
      )

    const first = await listAudit(t.deps, kmu, {})
    expect(first.rows).toHaveLength(50)
    expect(first.rows[0]!.id).toBe("aud_119")
    expect(first.nextCursor).toBeTruthy()

    await audit("aud_new", "ins_ipmr", new Date(base + 1_000))

    const second = await listAudit(t.deps, kmu, { cursor: first.nextCursor! })
    const third = await listAudit(t.deps, kmu, { cursor: second.nextCursor! })
    const seen = [...first.rows, ...second.rows, ...third.rows].map((r) => r.id)
    expect(seen).toHaveLength(120)
    expect(new Set(seen).size).toBe(120)
    expect(seen).not.toContain("aud_new")
    expect(third.nextCursor).toBeNull()
  })
})

describe("failed jobs", () => {
  let fail = true
  registerJobHandler("expire_invitations", () => {
    if (fail) throw new Error("mail server down")
  })

  async function failingJob() {
    await testDb()
      .insert(jobsOutbox)
      .values({
        id: "job_1",
        kind: "expire_invitations",
        payload: {},
        attempts: 3,
        lastError: "mail server down",
        createdAt: new Date(Date.now() - 600_000),
      })
  }

  it("lists jobs that failed three times, for KMU admins only", async () => {
    await failingJob()
    const rows = await failedJobs(t.deps, kmu)
    expect(rows).toEqual([
      expect.objectContaining({
        id: "job_1",
        kind: "expire_invitations",
        attempts: 3,
        lastError: "mail server down",
      }),
    ])
    await expect(failedJobs(t.deps, ipmrAdmin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })

  it("runs a retried job again", async () => {
    await failingJob()
    fail = false
    await retryJob(t.deps, kmu, "job_1")
    const [reset] = await testDb()
      .select()
      .from(jobsOutbox)
      .where(eq(jobsOutbox.id, "job_1"))
    expect(reset!.attempts).toBe(0)

    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    const [done] = await testDb()
      .select()
      .from(jobsOutbox)
      .where(eq(jobsOutbox.id, "job_1"))
    expect(done!.doneAt).toBeInstanceOf(Date)
    expect(await failedJobs(t.deps, kmu)).toEqual([])
  })
})

describe("audit institutes", () => {
  it("lists every institute by code for KMU admins only", async () => {
    const at = new Date()
    for (const [id, code] of [
      ["ins_pic", "PIC"],
      ["ins_ipmr", "IPMR"],
    ] as const)
      await testDb().insert(institutes).values({
        id,
        code,
        name: code,
        status: "constituent",
        city: "Peshawar",
        stage: "live",
        createdAt: at,
        updatedAt: at,
      })
    expect((await auditInstitutes(t.deps, kmu)).map((i) => i.code)).toEqual([
      "IPMR",
      "PIC",
    ])
    await expect(auditInstitutes(t.deps, ipmrAdmin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})
