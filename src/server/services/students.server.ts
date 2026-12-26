import { requireRole } from "@/domain/authz"
import {
  formatCnic,
  formatMobile,
  normaliseCnic,
  normaliseMobile,
} from "@/domain/students"
import { normaliseEnrollment } from "@/domain/text"
import { isOpen } from "@/domain/institute-choice"
import { AppError, pgCode, pgConstraint } from "@/lib/app-error"
import { getInstitute, getProgram } from "../repos/institutes.server"
import { getOwnFile } from "../repos/files.server"
import {
  addMembership,
  cnicTaken,
  getProfile,
  insertProfile,
  setMembershipInstitute,
  setProfileIdentity,
} from "../repos/people.server"
import { writeAudit } from "../repos/audit.server"
import {
  enrollmentTaken,
  getStudent,
  insertStudentShell,
  updateStudent,
} from "../repos/students.server"
import { verifyHuman } from "../turnstile.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { AcademicInput, RegisterInput } from "@/domain/students"

const TAKEN =
  "This enrollment number is already registered. Ask your institute admin."
const CNIC_TAKEN =
  "This CNIC is already registered. Sign in to that account, or ask your institute admin."
const LOCKED =
  "A supervisor has confirmed your details. Ask your institute admin to change them."

/** Creates the auth user and the student's empty records. No email is sent (spec D12). */
export async function registerStudentAccount(
  deps: Deps,
  input: RegisterInput,
  ip: string | null
): Promise<{ userId: string }> {
  await verifyHuman(deps, input.turnstileToken, ip)
  let userId: string
  try {
    ;({ userId } = await deps.ports.auth.signUp(
      input.fullName,
      input.email,
      input.password
    ))
  } catch (error) {
    if (error instanceof AppError && error.code === "CONFLICT")
      throw new AppError(
        "CONFLICT",
        "An account with this email already exists. Sign in instead.",
        { email: "An account with this email already exists." }
      )
    throw error
  }
  await deps.db.transaction(async (tx) => {
    await insertProfile(tx, {
      id: userId,
      fullName: input.fullName,
      email: input.email,
      addedVia: "self",
    })
    await addMembership(tx, { userId, role: "student", instituteId: null })
    await insertStudentShell(tx, userId)
  })
  return { userId }
}

export async function saveAcademicDetails(
  deps: Deps,
  viewer: Viewer,
  input: AcademicInput
): Promise<{ limited: boolean }> {
  requireRole(viewer, "student")
  const other = input.instituteId === "other"
  const otherProgram = input.programId === "other"
  const instituteId = other ? null : input.instituteId
  const enrollmentNo = input.enrollmentNo
    ? normaliseEnrollment(input.enrollmentNo)
    : null
  const cnic = input.cnic ? normaliseCnic(input.cnic) : null
  try {
    return await deps.db.transaction(async (tx) => {
      const s = await getStudent(tx, viewer.userId)
      if (!s) throw new AppError("NOT_FOUND", "Start by creating your account.")
      // A student of an unlisted institute may still move to it once it goes live.
      if (s.firstConfirmedAt && s.instituteId)
        throw new AppError("CONFLICT", LOCKED)
      let live = false
      if (instituteId) {
        const inst = await getInstitute(tx, instituteId)
        if (!inst || !isOpen(inst.stage))
          throw new AppError(
            "VALIDATION",
            "Choose your institute from the list.",
            {
              instituteId: "Choose your institute from the list.",
            }
          )
        live = inst.stage === "live"
        if (!otherProgram) {
          const p = await getProgram(tx, input.programId)
          if (!p || p.instituteId !== instituteId || !p.active)
            throw new AppError(
              "VALIDATION",
              "Choose your program from the list.",
              {
                programId: "Choose your program from the list.",
              }
            )
        }
        if (
          enrollmentNo &&
          (await enrollmentTaken(tx, instituteId, enrollmentNo, viewer.userId))
        )
          throw new AppError("CONFLICT", TAKEN, { enrollmentNo: TAKEN })
      }
      if (cnic && (await cnicTaken(tx, cnic, viewer.userId)))
        throw new AppError("CONFLICT", CNIC_TAKEN, { cnic: CNIC_TAKEN })
      if (
        input.cardPhotoFileId &&
        !(await getOwnFile(
          tx,
          input.cardPhotoFileId,
          "student_card",
          viewer.userId
        ))
      )
        throw new AppError(
          "VALIDATION",
          "Upload your student card photo again.",
          {
            cardPhotoFileId: "Upload your student card photo again.",
          }
        )
      await updateStudent(tx, viewer.userId, {
        instituteId,
        otherInstituteName: other ? input.otherInstituteName! : null,
        otherInstituteCity: other ? input.otherInstituteCity! : null,
        programId: otherProgram ? null : input.programId,
        otherProgramName: otherProgram ? input.otherProgramName! : null,
        programLevel: otherProgram ? input.programLevel! : null,
        semester: input.semester ?? null,
        enrollmentNo,
        registrationNo: input.registrationNo
          ? normaliseEnrollment(input.registrationNo)
          : null,
        batch: input.batch ?? null,
        cardPhotoFileId: input.cardPhotoFileId ?? s.cardPhotoFileId,
        detailsCompletedAt: s.detailsCompletedAt ?? new Date(),
      })
      await setMembershipInstitute(tx, viewer.userId, "student", instituteId)
      await setProfileIdentity(tx, viewer.userId, {
        mobile: input.mobile ? normaliseMobile(input.mobile) : null,
        cnic,
      })
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "student.details_saved",
        subjectType: "student",
        subjectId: viewer.userId,
        instituteId,
        data: { other },
      })
      return { limited: other || !live }
    })
  } catch (error) {
    // Two people saving the same number at once: the unique index decides.
    if (pgCode(error) === "23505")
      throw pgConstraint(error) === "profiles_cnic_uq"
        ? new AppError("CONFLICT", CNIC_TAKEN, { cnic: CNIC_TAKEN })
        : new AppError("CONFLICT", TAKEN, { enrollmentNo: TAKEN })
    throw error
  }
}

/** The stored details in form shape, for the profile page. */
export async function myAcademicDetails(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "student")
  const [s, p] = await Promise.all([
    getStudent(deps.db, viewer.userId),
    getProfile(deps.db, viewer.userId),
  ])
  if (!s?.detailsCompletedAt) return { details: null, locked: false }
  const details: AcademicInput = {
    instituteId: s.instituteId ?? "other",
    otherInstituteName: s.otherInstituteName ?? undefined,
    otherInstituteCity: s.otherInstituteCity ?? undefined,
    programId: s.programId ?? "other",
    otherProgramName: s.otherProgramName ?? undefined,
    programLevel: s.programLevel ?? undefined,
    semester: s.semester ?? undefined,
    enrollmentNo: s.enrollmentNo ?? undefined,
    registrationNo: s.registrationNo ?? undefined,
    mobile: p?.mobile ? formatMobile(p.mobile) : undefined,
    cnic: p?.cnic ? formatCnic(p.cnic) : undefined,
    batch: s.batch ?? undefined,
    cardPhotoFileId: s.cardPhotoFileId ?? undefined,
  }
  return { details, locked: Boolean(s.firstConfirmedAt && s.instituteId) }
}

export async function studentHome(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "student")
  const s = await getStudent(deps.db, viewer.userId)
  const [inst, prog] = await Promise.all([
    s?.instituteId ? getInstitute(deps.db, s.instituteId) : undefined,
    s?.programId ? getProgram(deps.db, s.programId) : undefined,
  ])
  const detailsDone = Boolean(s?.detailsCompletedAt)
  return {
    detailsDone,
    // Sending research waits until the student's institute is live.
    limited: detailsDone && inst?.stage !== "live",
    instituteName: inst?.name ?? s?.otherInstituteName ?? null,
    instituteLive: inst?.stage === "live",
    programName: prog?.name ?? s?.otherProgramName ?? null,
    semester: s?.semester ?? null,
    confirmedOnce: Boolean(s?.firstConfirmedAt),
  }
}
