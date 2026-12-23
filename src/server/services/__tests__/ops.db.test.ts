import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { auditLog, institutes } from "@/server/db/schema.server"
import {
  auditInstitutes,
  auditLog as listAudit,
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
  await resetTestDb(["audit_log", "profiles", "institutes"])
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
