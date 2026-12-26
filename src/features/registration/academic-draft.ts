import { academicInput } from "@/domain/students"
import type { AcademicInput, ProgramLevel } from "@/domain/students"

/** The academic form while it is being filled in: every field a string, "" when empty. */
export type AcademicDraft = {
  instituteId: string
  otherInstituteName: string
  otherInstituteCity: string
  programId: string
  otherProgramName: string
  programLevel: ProgramLevel | ""
  semester: string
  enrollmentNo: string
  registrationNo: string
  mobile: string
  cnic: string
  batch: string
  cardPhotoFileId: string
}

export const emptyDraft: AcademicDraft = {
  instituteId: "",
  otherInstituteName: "",
  otherInstituteCity: "",
  programId: "",
  otherProgramName: "",
  programLevel: "",
  semester: "",
  enrollmentNo: "",
  registrationNo: "",
  mobile: "",
  cnic: "",
  batch: "",
  cardPhotoFileId: "",
}

export function draftFrom(d: AcademicInput): AcademicDraft {
  return {
    instituteId: d.instituteId,
    otherInstituteName: d.otherInstituteName ?? "",
    otherInstituteCity: d.otherInstituteCity ?? "",
    programId: d.programId,
    otherProgramName: d.otherProgramName ?? "",
    programLevel: d.programLevel ?? "",
    semester: d.semester ? String(d.semester) : "",
    enrollmentNo: d.enrollmentNo ?? "",
    registrationNo: d.registrationNo ?? "",
    mobile: d.mobile ?? "",
    cnic: d.cnic ?? "",
    batch: d.batch ?? "",
    cardPhotoFileId: d.cardPhotoFileId ?? "",
  }
}

const orUndefined = (v: string) => (v.trim() ? v : undefined)

/** Checks the draft with the same rules the server uses; issues are keyed by field. */
export function checkDraft(
  d: AcademicDraft
):
  | { ok: true; input: AcademicInput }
  | { ok: false; issues: Record<string, string> } {
  const r = academicInput.safeParse({
    ...d,
    otherInstituteName: orUndefined(d.otherInstituteName),
    otherInstituteCity: orUndefined(d.otherInstituteCity),
    otherProgramName: orUndefined(d.otherProgramName),
    programLevel: d.programLevel || undefined,
    semester: d.semester ? Number(d.semester) : undefined,
    cardPhotoFileId: orUndefined(d.cardPhotoFileId),
  })
  if (r.success) return { ok: true, input: r.data }
  const issues: Record<string, string> = {}
  for (const i of r.error.issues) issues[String(i.path[0])] ??= i.message
  return { ok: false, issues }
}

/** Intake years from this year back seven, as "2021 to 2026". */
export function batchOptions(now = new Date()): Array<string> {
  const y = now.getFullYear()
  return Array.from({ length: 8 }, (_, i) => `${y - i} to ${y - i + 5}`)
}

/** Drops the errors of fields whose value changed, so a fixed field stops showing its old error. */
export function clearChangedErrors(
  errors: Record<string, string>,
  prev: AcademicDraft,
  next: AcademicDraft
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).filter(
      ([k]) =>
        !(k in next) ||
        prev[k as keyof AcademicDraft] === next[k as keyof AcademicDraft]
    )
  )
}
