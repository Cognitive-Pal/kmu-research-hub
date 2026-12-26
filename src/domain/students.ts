import { z } from "zod"
import { turnstileToken } from "./human-check"

export const PROGRAM_LEVELS = [
  "undergraduate",
  "ms_mphil",
  "phd",
  "diploma",
] as const
export type ProgramLevel = (typeof PROGRAM_LEVELS)[number]

/** Pakistani mobile numbers, stored as 11 digits starting 03. */
export function normaliseMobile(v: string): string | null {
  let d = v.replace(/\D/g, "")
  if (d.startsWith("92") && d.length === 12) d = "0" + d.slice(2)
  return /^03\d{9}$/.test(d) ? d : null
}

export const formatMobile = (d: string) => `${d.slice(0, 4)}-${d.slice(4)}`

/** CNIC or B-Form numbers (same 13-digit format), stored as digits only. */
export function normaliseCnic(v: string): string | null {
  const d = v.replace(/[\s-]/g, "")
  return /^\d{13}$/.test(d) ? d : null
}

export const formatCnic = (d: string) =>
  `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`

/** Enough of a CNIC to recognise a classmate, never the whole number. */
export const maskCnic = (d: string) =>
  `${d.slice(0, 5)}-•••••${d.slice(10, 12)}-${d.slice(12)}`

export const accountInput = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.email("Enter a valid email address.").max(254),
    password: z.string().min(8, "Use at least 8 characters.").max(128),
  })
  .refine(
    (v) =>
      ![v.email.toLowerCase(), v.fullName.toLowerCase()].includes(
        v.password.toLowerCase()
      ),
    {
      path: ["password"],
      message: "Do not use your email or name as the password.",
    }
  )
export type AccountInput = z.infer<typeof accountInput>

/** What the account step sends: the account plus the bot check. */
export const registerInput = z.intersection(
  accountInput,
  z.object({ turnstileToken })
)
export type RegisterInput = z.infer<typeof registerInput>

/** Text a person may leave out: an empty box counts as not given, anything typed must pass `check`. */
const optionalText = (check: z.ZodType<string, string>) =>
  z
    .string()
    .trim()
    .transform((v) => v || undefined)
    .pipe(check.optional())
    .optional()

/** Only the institute and program are required: a Research ID is made from them. */
export const academicInput = z
  .object({
    instituteId: z.string().min(1, "Choose your institute."),
    otherInstituteName: z.string().trim().max(200).optional(),
    otherInstituteCity: z.string().trim().max(80).optional(),
    programId: z.string().min(1, "Choose your program."),
    otherProgramName: z.string().trim().max(200).optional(),
    programLevel: z.enum(PROGRAM_LEVELS).optional(),
    semester: z.coerce
      .number({ error: "Choose your semester." })
      .int()
      .min(1, "Choose your semester.")
      .max(10, "Choose your semester.")
      .optional(),
    enrollmentNo: optionalText(
      z.string().min(3, "Enter at least 3 characters.").max(40)
    ),
    registrationNo: optionalText(
      z.string().min(3, "Enter at least 3 characters.").max(40)
    ),
    mobile: optionalText(
      z
        .string()
        .refine(
          (v) => normaliseMobile(v) !== null,
          "Enter a mobile number like 0312-4567890."
        )
    ),
    cnic: optionalText(
      z
        .string()
        .refine(
          (v) => normaliseCnic(v) !== null,
          "Enter your CNIC or B-Form number like 17301-1234567-1."
        )
    ),
    batch: optionalText(z.string().max(40)),
    cardPhotoFileId: z.string().max(64).optional(),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message })
    if (v.instituteId === "other") {
      if (!v.otherInstituteName)
        issue("otherInstituteName", "Enter the full name of your institute.")
      if (!v.otherInstituteCity) issue("otherInstituteCity", "Enter the city.")
      if (v.programId !== "other") issue("programId", "Type your program name.")
    }
    if (v.programId === "other") {
      if (!v.otherProgramName)
        issue("otherProgramName", "Enter your program name.")
      if (!v.programLevel) issue("programLevel", "Choose the program level.")
    }
  })
export type AcademicInput = z.infer<typeof academicInput>

export const PROGRAM_LEVEL_LABELS: Record<ProgramLevel, string> = {
  undergraduate: "Undergraduate",
  ms_mphil: "MS / MPhil",
  phd: "PhD",
  diploma: "Diploma",
}
