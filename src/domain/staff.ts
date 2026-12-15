import { z } from "zod"
import { normaliseMobile } from "./students"

export const DESIGNATIONS = [
  "Lecturer",
  "Assistant Professor",
  "Associate Professor",
  "Professor",
]
export const ACCESS = ["slip", "invitation"] as const
export type Access = (typeof ACCESS)[number]

export const MAX_IMPORT_ROWS = 200

export type AccountState =
  | "active"
  | "not_signed_in"
  | "invitation_sent"
  | "invitation_expired"
  | "deactivated"

/** How a staff account stands, for the supervisors list. `invitationExpiresAt` is the open invitation's, if any. */
export function accountState(
  a: {
    deactivated: boolean
    mustChangePassword: boolean
    firstSignInAt: Date | null
    invitationExpiresAt: Date | null
  },
  now: Date
): AccountState {
  if (a.deactivated) return "deactivated"
  if (a.mustChangePassword) return "not_signed_in"
  if (a.firstSignInAt) return "active"
  if (a.invitationExpiresAt)
    return a.invitationExpiresAt > now
      ? "invitation_sent"
      : "invitation_expired"
  return "not_signed_in"
}

const fullName = z.string().trim().min(2, "Enter the full name.").max(120)
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254))
const designation = z.string().trim().min(2, "Choose a designation.").max(80)
const optionalMobile = (message: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v : undefined))
    .refine((v) => v === undefined || normaliseMobile(v) !== null, message)
const mobile = optionalMobile("Enter a mobile number like 0333-9182736.")

export const supervisorInput = z.object({
  instituteId: z.string().min(1).max(64),
  fullName,
  designation,
  email,
  mobile,
  access: z.enum(ACCESS),
})
export type SupervisorInput = Omit<
  z.infer<typeof supervisorInput>,
  "mobile"
> & {
  mobile?: string
}

/** One faculty list row after column matching. Messages name the column, since they show next to a row. */
export const facultyRow = z.object({
  fullName: z.string().trim().min(2, "Full name is missing").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Email is not valid").max(254)),
  designation: z.string().trim().min(2, "Designation is missing").max(80),
  mobile: optionalMobile("Mobile number is not valid"),
})

/** The import as it crosses the wire: raw cells, checked row by row on the server. */
export const importInput = z.object({
  instituteId: z.string().min(1).max(64),
  access: z.enum(ACCESS),
  rows: z
    .array(
      z.object({
        fullName: z.string().max(200),
        email: z.string().max(254),
        designation: z.string().max(200),
        mobile: z.string().max(40).optional(),
      })
    )
    .min(1, "The file has no rows.")
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time.`),
})
export type ImportInput = z.infer<typeof importInput>

export const supervisorProfileInput = z.object({
  designation,
  placesPerSession: z.coerce.number().int().min(4).max(12),
  bio: z
    .string()
    .trim()
    .max(200, "Keep it under 200 characters.")
    .optional()
    .transform((v) => v || undefined),
})
export type SupervisorProfileInput = z.infer<typeof supervisorProfileInput>
