import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { institutes, profiles, supervisors } from "@/server/db/schema.server"
import {
  facultyRegistrationOptions,
  registerFacultyAccount,
} from "@/server/services/faculty.server"
import {
  registerStudentAccount,
  saveAcademicDetails,
} from "@/server/services/students.server"
import { viewerFor } from "@/server/viewer.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "institutes",
    "audit_log",
    "jobs_outbox",
  ])
  const at = new Date()
  for (const [id, code, stage] of [
    ["ins_ipmr", "IPMR", "live"],
    ["ins_new", "NEW", "setting_up"],
    ["ins_req", "REQ", "requested"],
    ["ins_off", "OFF", "suspended"],
  ] as const)
    await testDb()
      .insert(institutes)
      .values({
        id,
        name: `${code} institute`,
        code,
        status: "constituent",
        city: "Peshawar",
        stage,
        createdAt: at,
        updatedAt: at,
      })
})

const asma = {
  fullName: "Dr. Asma Qureshi",
  email: "asma@example.com",
  password: "walnut-harbour-ledger",
  turnstileToken: "ok",
  instituteId: "ins_ipmr",
  designation: "Assistant Professor",
  cnic: "17301-7654321-3",
  mobile: "0333-9182736",
}

describe("registerFacultyAccount", () => {
  it("creates an active supervisor who is signed in and sent no email", async () => {
    const t = testDeps()
    const { userId } = await registerFacultyAccount(t.deps, asma, null)

    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, userId))
    expect(p).toMatchObject({
      addedVia: "self",
      cnic: "1730176543213",
      mobile: "03339182736",
      mustChangePassword: false,
    })
    const [s] = await testDb()
      .select()
      .from(supervisors)
      .where(eq(supervisors.userId, userId))
    expect(s).toMatchObject({
      instituteId: "ins_ipmr",
      designation: "Assistant Professor",
      adminSeenAt: null,
      deactivatedAt: null,
    })
    const viewer = await viewerFor(testDb(), (await t.auth.port.currentUser())!)
    expect(viewer.memberships).toEqual([
      { role: "supervisor", instituteId: "ins_ipmr" },
    ])
    expect(t.mailer.outbox).toEqual([])
  })

  it("lets faculty join an institute that is still setting up", async () => {
    const t = testDeps()
    await expect(
      registerFacultyAccount(t.deps, { ...asma, instituteId: "ins_new" }, null)
    ).resolves.toHaveProperty("userId")
  })

  it("refuses an institute that is not setting up or live", async () => {
    for (const instituteId of ["ins_req", "ins_off", "ins_none"])
      await expect(
        registerFacultyAccount(testDeps().deps, { ...asma, instituteId }, null)
      ).rejects.toMatchObject({
        code: "VALIDATION",
        issues: { instituteId: "Choose your institute from the list." },
      })
  })

  it("refuses a CNIC a student already holds", async () => {
    const st = testDeps()
    const { userId } = await registerStudentAccount(
      st.deps,
      {
        fullName: "Ayesha Khan",
        email: "ayesha@example.com",
        password: "hamstring-season-41",
        turnstileToken: "ok",
      },
      null
    )
    const student = await viewerFor(
      testDb(),
      (await st.auth.port.currentUser())!
    )
    expect(student.userId).toBe(userId)
    await saveAcademicDetails(st.deps, student, {
      instituteId: "other",
      otherInstituteName: "Swat College",
      otherInstituteCity: "Mingora",
      programId: "other",
      otherProgramName: "DPT",
      programLevel: "undergraduate",
      semester: 3,
      enrollmentNo: "21-0147",
      registrationNo: "KMU-21-1",
      mobile: "0312-4567890",
      cnic: asma.cnic,
      batch: "2021",
    })

    await expect(
      registerFacultyAccount(testDeps().deps, asma, null)
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { cnic: expect.any(String) },
    })
  })

  it("refuses an email that already has an account", async () => {
    const t = testDeps()
    await registerFacultyAccount(t.deps, asma, null)
    await expect(
      registerFacultyAccount(t.deps, { ...asma, cnic: "17301-1111111-1" }, null)
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { email: expect.any(String) },
    })
  })

  it("fails the bot check before creating anything", async () => {
    const t = testDeps({ turnstile: { verify: async () => false } })
    await expect(registerFacultyAccount(t.deps, asma, null)).rejects.toThrow()
    expect(await testDb().select().from(profiles)).toEqual([])
  })
})

describe("facultyRegistrationOptions", () => {
  it("lists institutes that are setting up or live", async () => {
    const { institutes: list } = await facultyRegistrationOptions(
      testDeps().deps
    )
    expect(list.map((i) => i.code)).toEqual(["IPMR", "NEW"])
  })
})
