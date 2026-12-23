import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  files,
  institutes,
  memberships,
  profiles,
  programs,
  students,
} from "@/server/db/schema.server"
import {
  myAcademicDetails,
  registerStudentAccount,
  saveAcademicDetails,
  studentHome,
} from "@/server/services/students.server"
import { viewerFor } from "@/server/viewer.server"
import { testDeps } from "@/server/__tests__/helpers"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "students",
    "files",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
  ])
  const at = new Date()
  for (const [id, code, stage] of [
    ["ins_ipmr", "IPMR", "live"],
    ["ins_pic", "PIC", "live"],
    ["ins_new", "NEW", "setting_up"],
    ["ins_old", "OLD", "suspended"],
  ] as const) {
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
    await testDb()
      .insert(programs)
      .values({
        id: `prg_${code}`,
        instituteId: id,
        code: "DPT",
        name: "Doctor of Physical Therapy",
        level: "undergraduate",
        createdAt: at,
        updatedAt: at,
      })
  }
})

const academic = {
  instituteId: "ins_ipmr",
  programId: "prg_IPMR",
  semester: 9,
  enrollmentNo: "21-ipmr-0147",
  registrationNo: "KMU/2021/04781",
  mobile: "0312-4567890",
  cnic: "17301-1234567-1",
  batch: "2021 to 2026",
}
const otherInstitute = {
  ...academic,
  instituteId: "other",
  otherInstituteName: "Swat College of Rehabilitation Sciences",
  otherInstituteCity: "Mingora",
  programId: "other",
  otherProgramName: "Doctor of Physical Therapy",
  programLevel: "undergraduate" as const,
}

async function newStudent(email = "ayesha@example.com") {
  const t = testDeps()
  const { userId } = await registerStudentAccount(
    t.deps,
    {
      fullName: "Ayesha Khan",
      email,
      password: "hamstring-season-41",
      turnstileToken: "ok",
    },
    null
  )
  const user = (await t.auth.port.currentUser())!
  return { ...t, userId, viewer: await viewerFor(testDb(), user) }
}

describe("student registration", () => {
  it("creates the account without sending any email", async () => {
    const t = await newStudent()
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, t.userId))
    expect(p?.addedVia).toBe("self")
    expect(t.viewer.memberships).toEqual([
      { role: "student", instituteId: null },
    ])
    expect(t.mailer.outbox).toEqual([])
  })

  it("refuses the account when the bot check fails", async () => {
    const t = testDeps({ turnstile: { verify: async () => false } })
    await expect(
      registerStudentAccount(
        t.deps,
        {
          fullName: "Ayesha Khan",
          email: "ayesha@example.com",
          password: "hamstring-season-41",
          turnstileToken: "bad",
        },
        "1.1.1.1"
      )
    ).rejects.toMatchObject({ code: "VALIDATION" })
    expect(t.auth.users.size).toBe(0)
  })

  it("says plainly when the email already has an account", async () => {
    const t = await newStudent()
    await expect(
      registerStudentAccount(
        t.deps,
        {
          fullName: "Ayesha Khan",
          email: "ayesha@example.com",
          password: "another-password",
          turnstileToken: "ok",
        },
        null
      )
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("Sign in instead"),
    })
  })

  it("saves details and moves the student into the institute", async () => {
    const t = await newStudent()
    expect(await saveAcademicDetails(t.deps, t.viewer, academic)).toEqual({
      limited: false,
    })
    const [s] = await testDb()
      .select()
      .from(students)
      .where(eq(students.userId, t.userId))
    expect(s).toMatchObject({
      enrollmentNo: "21-IPMR-0147",
      programId: "prg_IPMR",
    })
    expect(s?.detailsCompletedAt).toBeTruthy()
    const [m] = await testDb()
      .select()
      .from(memberships)
      .where(eq(memberships.userId, t.userId))
    expect(m?.instituteId).toBe("ins_ipmr")
    const [p] = await testDb()
      .select()
      .from(profiles)
      .where(eq(profiles.id, t.userId))
    expect(p).toMatchObject({ mobile: "03124567890", cnic: "1730112345671" })
  })

  it("takes an institute that is setting up, as a limited account until it goes live", async () => {
    const t = await newStudent()
    expect(
      await saveAcademicDetails(t.deps, t.viewer, {
        ...academic,
        instituteId: "ins_new",
        programId: "prg_NEW",
      })
    ).toEqual({ limited: true })
    expect(await studentHome(t.deps, t.viewer)).toMatchObject({
      limited: true,
      instituteName: "NEW institute",
      instituteLive: false,
    })
  })

  it("refuses a suspended institute, or a program of another institute", async () => {
    const t = await newStudent()
    await expect(
      saveAcademicDetails(t.deps, t.viewer, {
        ...academic,
        instituteId: "ins_old",
        programId: "prg_OLD",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
    await expect(
      saveAcademicDetails(t.deps, t.viewer, {
        ...academic,
        programId: "prg_PIC",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("refuses an enrollment number another account at the institute holds", async () => {
    const first = await newStudent("first@example.com")
    await saveAcademicDetails(first.deps, first.viewer, academic)
    const t = await newStudent()
    await expect(
      saveAcademicDetails(t.deps, t.viewer, {
        ...academic,
        enrollmentNo: "21-IPMR-0147",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("already registered"),
      issues: { enrollmentNo: expect.any(String) },
    })
  })

  it("allows the same enrollment number at another institute", async () => {
    const first = await newStudent("first@example.com")
    await saveAcademicDetails(first.deps, first.viewer, academic)
    const t = await newStudent()
    await saveAcademicDetails(t.deps, t.viewer, {
      ...academic,
      instituteId: "ins_pic",
      programId: "prg_PIC",
      cnic: "17301-7654321-9",
    })
  })

  it("refuses a CNIC another account holds, at any institute", async () => {
    const first = await newStudent("first@example.com")
    await saveAcademicDetails(first.deps, first.viewer, academic)
    const t = await newStudent()
    await expect(
      saveAcademicDetails(t.deps, t.viewer, {
        ...academic,
        instituteId: "ins_pic",
        programId: "prg_PIC",
        cnic: "1730112345671",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { cnic: expect.stringContaining("already registered") },
    })
  })

  it("gives a limited account for an unlisted institute", async () => {
    const t = await newStudent()
    expect(await saveAcademicDetails(t.deps, t.viewer, otherInstitute)).toEqual(
      { limited: true }
    )
    expect(await studentHome(t.deps, t.viewer)).toMatchObject({
      detailsDone: true,
      limited: true,
      instituteName: "Swat College of Rehabilitation Sciences",
      programName: "Doctor of Physical Therapy",
    })
  })

  it("refuses a card photo the student did not upload", async () => {
    const t = await newStudent()
    await testDb()
      .insert(files)
      .values({
        id: "fil_x",
        kind: "student_card",
        objectKey: "student_card/fil_x.png",
        fileName: "x.png",
        contentType: "image/png",
        sizeBytes: 10,
        sha256: "0".repeat(64),
        instituteId: null,
        uploadedBy: "usr_someone_else",
        createdAt: new Date(),
      })
    await expect(
      saveAcademicDetails(t.deps, t.viewer, {
        ...academic,
        cardPhotoFileId: "fil_x",
      })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })

  it("locks the details once a supervisor has confirmed the student", async () => {
    const t = await newStudent()
    await saveAcademicDetails(t.deps, t.viewer, academic)
    await testDb()
      .update(students)
      .set({ firstConfirmedAt: new Date(), firstConfirmedBy: "usr_farah" })
      .where(eq(students.userId, t.userId))
    await expect(
      saveAcademicDetails(t.deps, t.viewer, { ...academic, semester: 10 })
    ).rejects.toMatchObject({ code: "CONFLICT" })
    expect(await myAcademicDetails(t.deps, t.viewer)).toMatchObject({
      locked: true,
    })
  })

  it("refuses someone without the student role", async () => {
    const t = await newStudent()
    await expect(
      saveAcademicDetails(t.deps, { ...t.viewer, memberships: [] }, academic)
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})

describe("profile and home", () => {
  it("prefills the profile form and shows the home card", async () => {
    const t = await newStudent()
    expect(await studentHome(t.deps, t.viewer)).toMatchObject({
      detailsDone: false,
    })
    await saveAcademicDetails(t.deps, t.viewer, academic)
    expect(await myAcademicDetails(t.deps, t.viewer)).toMatchObject({
      locked: false,
      details: {
        instituteId: "ins_ipmr",
        programId: "prg_IPMR",
        mobile: "0312-4567890",
        cnic: "17301-1234567-1",
        enrollmentNo: "21-IPMR-0147",
      },
    })
    expect(await studentHome(t.deps, t.viewer)).toEqual({
      detailsDone: true,
      limited: false,
      instituteName: "IPMR institute",
      instituteLive: true,
      programName: "Doctor of Physical Therapy",
      semester: 9,
      confirmedOnce: false,
    })
  })
})
