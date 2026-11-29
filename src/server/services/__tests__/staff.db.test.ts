import { eq, sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  institutes,
  invitations,
  memberships,
  profiles,
} from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import {
  addSupervisor,
  deactivateStaff,
  importFaculty,
  inviteAccount,
  newSlip,
  reactivateStaff,
  resendInvitation,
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
  instituteId: "ins_ipmr",
  fullName: "Dr. Asma Qureshi",
  designation: "Lecturer",
  email: "asma@example.com",
  access: "slip",
} as const
const bilal = {
  ...asma,
  fullName: "Dr. Bilal Hussain",
  designation: "Assistant Professor",
  email: "bilal@example.com",
  access: "invitation",
} as const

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

describe("addSupervisor", () => {
  it("adds a supervisor with a slip: no email, one-time password works, flags set", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, asma)
    expect(r.slip).toMatchObject({
      email: "asma@example.com",
      instituteCode: "IPMR",
      signInAt: "localhost:3000",
    })
    expect(r.slip!.password).toMatch(/^[A-Z]+-\d{4}-[A-Z]+$/)
    expect(t.auth.users.get(r.userId)?.password).toBe(r.slip!.password)
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, r.userId))
    expect(p).toMatchObject({ addedVia: "slip", mustChangePassword: true })
    expect(p!.oneTimeExpiresAt!.getTime() - Date.now()).toBeGreaterThan(
      13.9 * 86_400_000
    )
    await drain()
    expect(t.mailer.outbox).toHaveLength(0)
  })

  it("adds a supervisor with an invitation: email with a link, no usable password", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, bilal)
    expect(r.slip).toBeUndefined()
    await drain()
    expect(t.mailer.outbox[0]).toMatchObject({
      to: "bilal@example.com",
      subject: "You are invited to supervise research on Research Hub",
    })
    expect(t.mailer.outbox[0]!.text).toMatch(
      /http:\/\/localhost:3000\/invite\/[A-Za-z0-9_-]{22}/
    )
    const [inv] = await testDb().select().from(invitations)
    expect(inv).toMatchObject({ userId: r.userId, purpose: "supervisor" })
    const link = /\/invite\/[\w-]+/.exec(t.mailer.outbox[0]!.text)![0]
    const outbox = JSON.stringify(
      await testDb().execute(sql`select * from jobs_outbox`)
    )
    expect(outbox).not.toContain(link)
    expect(t.mailer.outbox[0]!.text).not.toContain(inv!.tokenHash)
  })

  it("refuses another institute's admin and duplicate emails", async () => {
    await expect(addSupervisor(t.deps, picAdmin, asma)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
    await addSupervisor(t.deps, ipmrAdmin, asma)
    await expect(
      addSupervisor(t.deps, ipmrAdmin, {
        ...asma,
        fullName: "Dr. Asma Q",
        email: "ASMA@example.com",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })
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
      addSupervisor({ ...t.deps, db }, ipmrAdmin, asma)
    ).rejects.toThrow("database is down")
    const [orphan] = [...t.auth.users.values()]
    expect(orphan).toMatchObject({ email: "asma@example.com", banned: true })
  })

  it("never stores the one-time password", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, asma)
    const dump = JSON.stringify(
      await testDb().execute(
        sql`select * from profiles, supervisors, audit_log`
      )
    )
    expect(dump).not.toContain(r.slip!.password)
  })
})

describe("newSlip", () => {
  it("replaces the old password and cancels a waiting invitation", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, bilal)
    const s = await newSlip(t.deps, ipmrAdmin, r.userId)
    expect(t.auth.users.get(r.userId)?.password).toBe(s.password)
    const [inv] = await testDb().select().from(invitations)
    expect(inv!.revokedAt).not.toBeNull()
    const s2 = await newSlip(t.deps, ipmrAdmin, r.userId)
    expect(s2.password).not.toBe(s.password)
    expect(t.auth.users.get(r.userId)?.password).toBe(s2.password)
  })

  it("refuses another institute's admin", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, asma)
    await expect(newSlip(t.deps, picAdmin, r.userId)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})

describe("resendInvitation", () => {
  it("sends a fresh link, cancels the old one and the slip password", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, asma)
    await resendInvitation(t.deps, ipmrAdmin, r.userId)
    await drain()
    expect(t.mailer.outbox).toHaveLength(1)
    expect(t.auth.users.get(r.userId)?.password).not.toBe(r.slip!.password)
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, r.userId))
    expect(p!.mustChangePassword).toBe(false)
    await resendInvitation(t.deps, ipmrAdmin, r.userId)
    const invs = await testDb().select().from(invitations)
    expect(invs.filter((i) => !i.revokedAt)).toHaveLength(1)
  })

  it("refuses once the supervisor has signed in", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, bilal)
    await testDb()
      .update(profiles)
      .set({ firstSignInAt: new Date() })
      .where(eq(profiles.id, r.userId))
    await expect(
      resendInvitation(t.deps, ipmrAdmin, r.userId)
    ).rejects.toMatchObject({ code: "CONFLICT" })
  })
})

describe("deactivateStaff", () => {
  it("blocks sign-in until reactivated, and refuses other institutes", async () => {
    const r = await addSupervisor(t.deps, ipmrAdmin, asma)
    await expect(
      deactivateStaff(t.deps, picAdmin, r.userId, "Left")
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await deactivateStaff(t.deps, ipmrAdmin, r.userId, "Left the institute")
    expect(t.auth.users.get(r.userId)?.banned).toBe(true)
    const [m] = await testDb()
      .select()
      .from(memberships)
      .where(eq(memberships.userId, r.userId))
    expect(m!.status).toBe("deactivated")
    await reactivateStaff(t.deps, ipmrAdmin, r.userId)
    expect(t.auth.users.get(r.userId)?.banned).toBe(false)
  })
})

describe("importFaculty", () => {
  it("adds valid rows, skips bad and existing ones, and makes slips", async () => {
    await addSupervisor(t.deps, ipmrAdmin, asma)
    const r = await importFaculty(t.deps, ipmrAdmin, {
      instituteId: "ins_ipmr",
      access: "slip",
      rows: [
        {
          fullName: "Dr. Imran Ullah",
          email: "imran@example.com",
          designation: "Associate Professor",
          expertise: ["cardiac rehab"],
        },
        { fullName: "Dr. Asma", email: "asma@example.com", designation: "L" },
        { fullName: "Dr. Y", email: "nope", designation: "Lecturer" },
        {
          fullName: "Dr. Imran again",
          email: "IMRAN@example.com",
          designation: "Professor",
        },
      ],
    })
    expect(r.added).toBe(1)
    expect(r.slips.map((s) => s.email)).toEqual(["imran@example.com"])
    expect(r.skipped).toEqual([
      { email: "asma@example.com", reason: "Designation is missing" },
      { email: "nope", reason: "Email is not valid" },
      { email: "IMRAN@example.com", reason: "Listed twice in the file" },
    ])
  })

  it("skips an email that already has an account", async () => {
    await addSupervisor(t.deps, ipmrAdmin, asma)
    const r = await importFaculty(t.deps, ipmrAdmin, {
      instituteId: "ins_ipmr",
      access: "invitation",
      rows: [
        {
          fullName: "Dr. Asma Qureshi",
          email: "asma@example.com",
          designation: "Lecturer",
        },
      ],
    })
    expect(r).toMatchObject({
      added: 0,
      skipped: [
        { email: "asma@example.com", reason: "Already on Research Hub" },
      ],
    })
  })
})

describe("supervisorsList", () => {
  it("shows how each was added and where their account stands", async () => {
    const a = await addSupervisor(t.deps, ipmrAdmin, asma)
    await addSupervisor(t.deps, ipmrAdmin, bilal)
    const list = await supervisorsList(t.deps, ipmrAdmin, {
      instituteId: "ins_ipmr",
    })
    expect(list).toMatchObject([
      {
        userId: a.userId,
        name: "Dr. Asma Qureshi",
        addedVia: "slip",
        account: "not_signed_in",
        slipMadeAt: expect.any(Date),
        waitingRequests: 0,
      },
      {
        name: "Dr. Bilal Hussain",
        addedVia: "invitation",
        account: "invitation_sent",
        invitationExpiresAt: expect.any(Date),
      },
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
      subject: "You are invited to run PIC on Research Hub",
    })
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
