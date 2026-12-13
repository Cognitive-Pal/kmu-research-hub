import {
  PROGRAM_LEVEL_LABELS,
  formatCnic,
  formatMobile,
  normaliseCnic,
  normaliseMobile,
} from "@/domain/students"
import type { AcademicDraft } from "./academic-draft"
import type { RegistrationOptions } from "./registration.queries"

/** The academic details as a plain list, for the check-and-confirm step. */
export function academicRows(
  v: AcademicDraft,
  options: RegistrationOptions
): Array<[string, string, boolean?]> {
  const institute = options.institutes.find((i) => i.id === v.instituteId)
  const program = options.programs.find((p) => p.id === v.programId)
  const level = program?.level ?? v.programLevel
  return [
    ["University", "Khyber Medical University"],
    [
      "Institute",
      institute
        ? `${institute.code}, ${institute.city} (${institute.status})`
        : `${v.otherInstituteName}, ${v.otherInstituteCity} (not on Research Hub yet)`,
    ],
    [
      "Program",
      [
        program?.name ?? v.otherProgramName,
        level ? PROGRAM_LEVEL_LABELS[level].toLowerCase() : "",
        `semester ${v.semester}`,
      ]
        .filter(Boolean)
        .join(", "),
    ],
    [
      "Enrollment number",
      v.enrollmentNo.replace(/\s+/g, "").toUpperCase(),
      true,
    ],
    ["Registration number", v.registrationNo, true],
    ["Mobile", formatMobile(normaliseMobile(v.mobile) ?? v.mobile), true],
    ["CNIC or B-Form", formatCnic(normaliseCnic(v.cnic) ?? v.cnic), true],
    ["Batch", v.batch],
    ["Student card photo", v.cardPhotoFileId ? "Added" : "Not added"],
  ]
}
