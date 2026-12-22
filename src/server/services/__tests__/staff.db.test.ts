import { eq, sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  institutes,
  invitations,
  memberships,
  supervisors,
} from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import { registerFacultyAccount } from "@/server/services/faculty.server"
import {
  deactivateStaff,
  inviteAccount,
  markFacultySeen,
  reactivateStaff,
  supervisorsList,
} from "@/server/services/staff.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"

afterAll(closeTestDb)

const admin = (userId: string, instituteId: string): Viewer => ({
  userId,
  name: "Kashif Mehmood",
  email: `${userId}@example.com`,
  memberships: [{ role: "institute_admin", instituteId }],
  mustChangePassword: false,
  slipExpired: false,
})
const ipmrAdmin = admin("usr_admin_ipmr", "ins_ipmr")
const picAdmin = admin("usr_admin_pic", "ins_pic")
const kmuAdmin: Viewer = {
  ...admin("usr_kmu", "ins_ipmr"),
  memberships: [{ role: "kmu_admin", instituteId: null }],
}

const asma = {
  fullName: "Dr. Asma Qureshi",
  email: "asma@example.com",
  password: "walnut-harbour-ledger",
  turnstileToken: "ok",
  instituteId: "ins_ipmr",
  designation: "Lecturer",
  cnic: "17301-7654321-3",
  mobile: "0333-9182736",
}
const bilal = {
  ...asma,
  fullName: "Dr. Bilal Hussain",
  email: "bilal@example.com",
  designation: "Assistant Professor",
  cnic: "17301-1111111-1",
}
const register = (p: typeof asma) => registerFacultyAccount(t.deps, p, null)

let t: ReturnType<typeof testDeps>
const drain = () =>
  drainPendingJobs(testDb(), t.deps.ports, { olderThanMs: 0, limit: 10 })

beforeEach(async () => {
  await resetTestDb([
    "supervisors",
    "invitations",
    "memberships",
    "profiles",
    "institutes",
    "audit_log",
    "jobs_outbox",
  ])
  const at = new Date()
  for (const [id, code] of [
    ["ins_ipmr", "IPMR"],
    ["ins_pic", "PIC"],
  ] as const)
    await testDb()
      .insert(institutes)
      .values({
        id,
        name: `${code} institute`,
        code,
        status: "constituent",
        city: "Peshawar",
        stage: "live",
        createdAt: at,
        updatedAt: at,
      })
  t = testDeps()
})

describe("deactivateStaff", () => {
  it("blocks sign-in until reactivated, and refuses other institutes", async () => {
    const r = await register(asma)
    await expect(
      deactivateStaff(t.deps, picAdmin, r.userId, "Left")
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await deactivateStaff(t.deps, ipmrAdmin, r.userId, "Not on our faculty")
    expect(t.auth.users.get(r.userId)?.banned).toBe(true)
    const [m] = await testDb()
      .select()
      .from(memberships)
      .where(eq(memberships.userId, r.userId))
    expect(m!.status).toBe("deactivated")
    await expect(
      reactivateStaff(t.deps, picAdmin, r.userId)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await reactivateStaff(t.deps, ipmrAdmin, r.userId)
    expect(t.auth.users.get(r.userId)?.banned).toBe(false)
  })
})

describe("supervisorsList", () => {
  it("shows unchecked faculty first, with their CNIC and mobile", async () => {
    const a = await register(asma)
    const b = await register(bilal)
    await markFacultySeen(t.deps, ipmrAdmin, a.userId)
    const list = await supervisorsList(t.deps, ipmrAdmin, {
      instituteId: "ins_ipmr",
    })
    expect(list).toMatchObject([
      {
        userId: b.userId,
        name: "Dr. Bilal Hussain",
        cnic: "1730111111111",
        mobile: "03339182736",
        registeredAt: expect.any(Date),
        isNew: true,
        active: true,
        waitingRequests: 0,
      },
      { userId: a.userId, name: "Dr. Asma Qureshi", isNew: false },
    ])
    expect(
      await supervisorsList(t.deps, ipmrAdmin, {
        instituteId: "ins_ipmr",
        search: "bilal",
      })
    ).toHaveLength(1)
    await expect(
      supervisorsList(t.deps, picAdmin, { instituteId: "ins_ipmr" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("markFacultySeen", () => {
  it("keeps the first time the admin checked, and refuses other institutes", async () => {
    const r = await register(asma)
    await expect(
      markFacultySeen(t.deps, picAdmin, r.userId)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await markFacultySeen(t.deps, ipmrAdmin, r.userId)
    const seen = async () =>
      (
        await testDb()
          .select({ at: supervisors.adminSeenAt })
          .from(supervisors)
          .where(eq(supervisors.userId, r.userId))
      )[0]!.at
    const first = await seen()
    expect(first).toBeInstanceOf(Date)
    await markFacultySeen(t.deps, ipmrAdmin, r.userId)
    expect(await seen()).toEqual(first)
  })
})

describe("inviteAccount", () => {
  it("invites an institute admin by email", async () => {
    const r = await inviteAccount(t.deps, kmuAdmin, {
      purpose: "institute_admin",
      instituteId: "ins_pic",
      fullName: "Dr. Sana Gul",
      email: "sana@example.com",
    })
    const [m] = await testDb()
      .select()
      .from(memberships)
      .where(eq(memberships.userId, r.userId))
    expect(m).toMatchObject({ role: "institute_admin", instituteId: "ins_pic" })
    await drain()
    expect(t.mailer.outbox[0]).toMatchObject({
      to: "sana@example.com",
      subject: "Set up PIC on Research Hub",
    })
  })

  it("stores only the token's hash, never the link", async () => {
    await inviteAccount(t.deps, kmuAdmin, {
      purpose: "institute_admin",
      instituteId: "ins_pic",
      fullName: "Dr. Sana Gul",
      email: "sana@example.com",
    })
    await drain()
    const [inv] = await testDb().select().from(invitations)
    const link = /\/invite\/[\w-]+/.exec(t.mailer.outbox[0]!.text)![0]
    const outbox = JSON.stringify(
      await testDb().execute(sql`select * from jobs_outbox`)
    )
    expect(outbox).not.toContain(link)
    expect(t.mailer.outbox[0]!.text).not.toContain(inv!.tokenHash)
  })

  it("bans the auth user when the database write fails, so no orphan can sign in", async () => {
    const db = new Proxy(testDb(), {
      get(target, prop) {
        if (prop === "transaction")
          return () => Promise.reject(new Error("database is down"))
        const v: unknown = Reflect.get(target, prop)
        return typeof v === "function" ? v.bind(target) : v
      },
    })
    await expect(
      inviteAccount({ ...t.deps, db }, kmuAdmin, {
        purpose: "institute_admin",
        instituteId: "ins_pic",
        fullName: "Dr. Sana Gul",
        email: "sana@example.com",
      })
    ).rejects.toThrow("database is down")
    const [orphan] = [...t.auth.users.values()]
    expect(orphan).toMatchObject({ email: "sana@example.com", banned: true })
  })

  it("is only for KMU admins", async () => {
    await expect(
      inviteAccount(t.deps, ipmrAdmin, {
        purpose: "institute_admin",
        instituteId: "ins_ipmr",
        fullName: "X Y",
        email: "x@example.com",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
