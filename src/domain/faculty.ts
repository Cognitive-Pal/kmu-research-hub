import { z } from "zod"
import { turnstileToken } from "./human-check"
import { accountInput, normaliseCnic, normaliseMobile } from "./students"

/** What a faculty member gives about themselves when they register. */
export const facultyDetails = z.object({
  instituteId: z.string().min(1, "Choose your institute.").max(64),
  designation: z.string().trim().min(2, "Choose your designation.").max(80),
  cnic: z
    .string()
    .refine(
      (v) => normaliseCnic(v) !== null,
      "Enter your CNIC like 17301-1234567-1."
    ),
  mobile: z
    .string()
    .refine(
      (v) => normaliseMobile(v) !== null,
      "Enter a mobile number like 0333-9182736."
    ),
})
export type FacultyDetails = z.infer<typeof facultyDetails>

/** The faculty sign-up form as it crosses the wire: account, bot check and details in one call. */
export const facultyRegisterInput = z.intersection(
  accountInput,
  facultyDetails.extend({ turnstileToken })
)
export type FacultyRegisterInput = z.infer<typeof facultyRegisterInput>
