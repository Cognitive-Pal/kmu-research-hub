import {
  PROGRAM_LEVEL_LABELS,
  formatCnic,
  formatMobile,
  normaliseCnic,
  normaliseMobile,
} from "@/domain/students"
import type { AcademicDraft } from "./academic-draft"
import type { InstituteChoice } from "./institute-choice.queries"

/** The academic details as a plain list, for the check-and-confirm step. */
export function academicRows(
  v: AcademicDraft,
  choice: InstituteChoice | null | undefined
): Array<[string, string, boolean?]> {
  const institute = choice?.institute
  const program = choice?.programs.find((p) => p.id === v.programId)
  const level = program?.level ?? v.programLevel
  return [
    ["University", "Khyber Medical University"],
    [
      "Institute",
      institute
        ? `${institute.name}, ${institute.city} (${institute.live ? "open on Research Hub" : "getting ready"})`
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
