import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, memberships, programs } from "@/server/db/schema.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"
import {
  getSetup,
  goLive,
  savePrograms,
  updateInstituteProfile,
} from "@/server/services/institutes-setup.server"
import { addSupervisor } from "@/server/services/staff.server"
import {
  registerStudentAccount,
  registrationOptions,
  saveAcademicDetails,
} from "@/server/services/students.server"
import { testDeps } from "@/server/__tests__/helpers"
import type { Viewer } from "@/domain/authz"

afterAll(closeTestDb)

const viewer = (
  userId: string,
  role: "institute_admin" | "kmu_admin" | "student",
  instituteId: string | null
): Viewer => ({
  userId,
  name: "Rubina Bibi",
  email: `${userId}@example.com`,
  memberships: [{ role, instituteId }],
  mustChangePassword: false,
  slipExpired: false,
})
const insAdmin = viewer("usr_ins_admin", "institute_admin", "ins_ins")
const otherAdmin = viewer("usr_other", "institute_admin", "ins_other")
const kmu = viewer("usr_kmu", "kmu_admin", null)

let t: ReturnType<typeof testDeps>
beforeEach(async () => {
  await resetTestDb([
    "students",
    "supervisors",
    "invitations",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
    "jobs_outbox",
  ])
  const at = new Date()
  await testDb().insert(institutes).values({
    id: "ins_ins",
    name: "Institute of Nursing Sciences",
    code: "INS",
    status: "constituent",
    city: "Peshawar",
    stage: "setting_up",
    createdAt: at,
    updatedAt: at,
  })
  t = testDeps()
})

const confirmProfile = () =>
  updateInstituteProfile(t.deps, insAdmin, {
    instituteId: "ins_ins",
    name: "Institute of Nursing Sciences",
    city: "Peshawar",
    status: "constituent",
  })
const addBsn = () =>
  savePrograms(t.deps, insAdmin, {
    instituteId: "ins_ins",
    programs: [
      {
        name: "BS Nursing (Generic)",
        code: "BSN",
        level: "undergraduate",
        active: true,
      },
    ],
  })

describe("institute setup", () => {
  it("ticks the checklist as the profile, programs and a supervisor are added, then goes live", async () => {
    let s = await getSetup(t.deps, insAdmin, "ins_ins")
    expect(s.checklist.canGoLive).toBe(false)
    expect(s.counts).toMatchObject({
      profileComplete: false,
      activePrograms: 0,
    })

    await confirmProfile()
    await addBsn()
    s = await getSetup(t.deps, insAdmin, "ins_ins")
    expect(s.counts).toMatchObject({
      profileComplete: true,
      activePrograms: 1,
      supervisors: 0,
    })
    await expect(goLive(t.deps, insAdmin, "ins_ins")).rejects.toMatchObject({
      code: "CONFLICT",
    })

    await addSupervisor(t.deps, insAdmin, {
      instituteId: "ins_ins",
      fullName: "Dr. Asma Qureshi",
      designation: "Lecturer",
      email: "asma@example.com",
      access: "slip",
    })
    expect(
      (await getSetup(t.deps, insAdmin, "ins_ins")).checklist.canGoLive
    ).toBe(true)
    await goLive(t.deps, insAdmin, "ins_ins")
    const [inst] = await testDb()
      .select()
      .from(institutes)
      .where(eq(institutes.id, "ins_ins"))
    expect(inst).toMatchObject({ stage: "live" })
    expect(inst!.liveAt).toBeInstanceOf(Date)
  })

  it("lets a student of an unlisted institute pick it once it is live", async () => {
    const { userId } = await registerStudentAccount(
      t.deps,
      {
        fullName: "Ayesha Khan",
        email: "ayesha@example.com",
        password: "hamstring-season-41",
        turnstileToken: "ok",
      },
      null
    )
    const student = viewer(userId, "student", null)
    const details = {
      semester: 7,
      enrollmentNo: "INS-2022-031",
      registrationNo: "KMU-22-1187",
      mobile: "0312-4567890",
      cnic: "17301-1234567-1",
      batch: "2022-2026",
    }
    await saveAcademicDetails(t.deps, student, {
      ...details,
      instituteId: "other",
      otherInstituteName: "Institute of Nursing Sciences",
      otherInstituteCity: "Peshawar",
      programId: "other",
      otherProgramName: "BS Nursing",
      programLevel: "undergraduate",
    })

    await confirmProfile()
    await addBsn()
    await addSupervisor(t.deps, insAdmin, {
      instituteId: "ins_ins",
      fullName: "Dr. Asma Qureshi",
      designation: "Lecturer",
      email: "asma@example.com",
      access: "slip",
    })
    await goLive(t.deps, kmu, "ins_ins")
    const options = await registrationOptions(t.deps)
    expect(options.institutes.map((i) => i.code)).toContain("INS")
    const bsn = options.programs.find((p) => p.code === "BSN")!
    await saveAcademicDetails(t.deps, student, {
      ...details,
      instituteId: "ins_ins",
      programId: bsn.id,
    })
  })

  it("emails the KMU admins when an institute goes live", async () => {
    const { userId } = await registerStudentAccount(
      t.deps,
      {
        fullName: "Dr. Nadia Rehman",
        email: "nadia@example.com",
        password: "walnut-harbour-ledger",
        turnstileToken: "ok",
      },
      null
    )
    await testDb()
      .update(memberships)
      .set({ role: "kmu_admin" })
      .where(eq(memberships.userId, userId))
    await confirmProfile()
    await addBsn()
    await addSupervisor(t.deps, insAdmin, {
      instituteId: "ins_ins",
      fullName: "Dr. Asma Qureshi",
      designation: "Lecturer",
      email: "asma@example.com",
      access: "slip",
    })
    await goLive(t.deps, insAdmin, "ins_ins")
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    expect(t.mailer.outbox).toContainEqual(
      expect.objectContaining({
        to: "nadia@example.com",
        subject: "INS is live on Research Hub",
      })
    )
  })

  it("never changes a locked program code, and deactivates instead of deleting", async () => {
    await addBsn()
    const [p] = await testDb().select().from(programs)
    await testDb()
      .update(programs)
      .set({ codeLockedAt: new Date() })
      .where(eq(programs.id, p!.id))
    await expect(
      savePrograms(t.deps, insAdmin, {
        instituteId: "ins_ins",
        programs: [
          {
            id: p!.id,
            name: p!.name,
            code: "BSNG",
            level: "undergraduate",
            active: true,
          },
        ],
      })
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "This code is already used in Research IDs and cannot change.",
    })
    await savePrograms(t.deps, insAdmin, {
      instituteId: "ins_ins",
      programs: [
        {
          id: p!.id,
          name: "BS Nursing",
          code: "BSN",
          level: "undergraduate",
          active: false,
        },
      ],
    })
    const [after] = await testDb().select().from(programs)
    expect(after).toMatchObject({ name: "BS Nursing", active: false })
  })

  it("changes the institute code only while unlocked and before go-live", async () => {
    await updateInstituteProfile(t.deps, insAdmin, {
      instituteId: "ins_ins",
      name: "Institute of Nursing Sciences",
      city: "Peshawar",
      status: "constituent",
      code: "INSC",
    })
    expect((await getSetup(t.deps, insAdmin, "ins_ins")).institute.code).toBe(
      "INSC"
    )
    await testDb()
      .update(institutes)
      .set({ codeLockedAt: new Date() })
      .where(eq(institutes.id, "ins_ins"))
    await expect(
      updateInstituteProfile(t.deps, kmu, {
        instituteId: "ins_ins",
        name: "Institute of Nursing Sciences",
        city: "Peshawar",
        status: "constituent",
        code: "INS",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("refuses another institute's admin", async () => {
    await expect(getSetup(t.deps, otherAdmin, "ins_ins")).rejects.toMatchObject(
      {
        code: "FORBIDDEN",
      }
    )
    await expect(goLive(t.deps, otherAdmin, "ins_ins")).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
    await expect(
      savePrograms(t.deps, otherAdmin, { instituteId: "ins_ins", programs: [] })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
