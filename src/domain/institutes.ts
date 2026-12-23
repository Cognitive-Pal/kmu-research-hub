import { z } from "zod"
import { turnstileToken } from "./human-check"
import { PROGRAM_LEVELS, normaliseMobile } from "./students"
import { isValidCode } from "./text"
import type { UniversityRules } from "./rules"

export const formatRequestRef = (year: number, n: number) =>
  `REQ-${year}-${String(n).padStart(4, "0")}`

export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isValidCode, "Use 2 to 8 capital letters or digits, such as IPMR.")

export const programInput = z.object({
  name: z.string().trim().min(3, "Enter the program name.").max(200),
  code: codeSchema,
  level: z.enum(PROGRAM_LEVELS),
})

/** Adds an issue to every program whose code is already used earlier in the list. */
function uniqueProgramCodes(
  programs: Array<{ code: string }>,
  ctx: z.RefinementCtx
) {
  const seen = new Set<string>()
  programs.forEach((p, i) => {
    if (seen.has(p.code))
      ctx.addIssue({
        code: "custom",
        path: ["programs", i, "code"],
        message: "Each program needs its own code.",
      })
    seen.add(p.code)
  })
}

export const instituteRequestInput = z
  .object({
    name: z.string().trim().min(3, "Enter the institute's full name.").max(200),
    code: codeSchema,
    status: z.enum(["constituent", "affiliated"]),
    city: z.string().trim().min(2, "Enter the city.").max(80),
    affiliationNumber: z.string().trim().max(60).optional(),
    head: z.object({
      name: z.string().trim().min(3, "Enter the head's name.").max(120),
      designation: z.string().trim().min(2, "Enter the designation.").max(80),
    }),
    focal: z.object({
      name: z.string().trim().min(3, "Enter the focal person's name.").max(120),
      email: z.email("Enter a valid email address.").max(254),
      mobile: z
        .string()
        .refine(
          (v) => normaliseMobile(v) !== null,
          "Enter a mobile number like 0312-4567890."
        ),
    }),
    programs: z.array(programInput).min(1, "Add at least one program.").max(30),
    letterFileId: z.string().min(1, "Attach the authorisation letter.").max(64),
    turnstileToken,
  })
  .superRefine((v, ctx) => {
    if (v.status === "affiliated" && !v.affiliationNumber)
      ctx.addIssue({
        code: "custom",
        path: ["affiliationNumber"],
        message: "Enter the KMU affiliation number.",
      })
    uniqueProgramCodes(v.programs, ctx)
  })
export type InstituteRequestInput = z.infer<typeof instituteRequestInput>

/** The focal person KMU makes an institute's admin, with a password KMU chooses and hands over in person. */
export const newFocalInput = z
  .object({
    name: z.string().trim().min(3, "Enter the focal person's name.").max(120),
    email: z.email("Enter a valid email address.").max(254),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(128, "Use at most 128 characters."),
  })
  .refine(
    (f) =>
      ![f.email.toLowerCase(), f.name.toLowerCase()].includes(
        f.password.toLowerCase()
      ),
    {
      path: ["password"],
      message: "Do not use their email or name as the password.",
    }
  )
export type NewFocalInput = z.infer<typeof newFocalInput>

/** KMU adds an institute directly. The focal person is optional: many institutes have none yet. */
export const addInstituteInput = z.object({
  name: z.string().trim().min(3, "Enter the institute's full name.").max(200),
  code: codeSchema,
  status: z.enum(["constituent", "affiliated"]),
  city: z.string().trim().min(2, "Enter the city.").max(80),
  focal: newFocalInput.optional(),
})
export type AddInstituteInput = z.infer<typeof addInstituteInput>

/**
 * KMU edits an institute it added or approved, and its focal person. A blank password keeps the
 * current one. `newFocal` makes the first admin of an institute that has none.
 */
export const editInstituteInput = z.object({
  instituteId: z.string().min(1).max(64),
  name: addInstituteInput.shape.name,
  code: codeSchema,
  status: addInstituteInput.shape.status,
  city: addInstituteInput.shape.city,
  focal: z
    .object({
      userId: z.string().min(1).max(64),
      name: z.string().trim().min(3, "Enter the focal person's name.").max(120),
      email: z.email("Enter a valid email address.").max(254),
      password: z
        .string()
        .max(128, "Use at most 128 characters.")
        .optional()
        .transform((v) => v || undefined)
        .refine((v) => v === undefined || v.length >= 8, {
          message: "Use at least 8 characters.",
        }),
    })
    .refine(
      (f) =>
        !f.password ||
        ![f.email.toLowerCase(), f.name.toLowerCase()].includes(
          f.password.toLowerCase()
        ),
      {
        path: ["password"],
        message: "Do not use their email or name as the password.",
      }
    )
    .optional(),
  newFocal: newFocalInput.optional(),
})
export type EditInstituteInput = z.input<typeof editInstituteInput>

/** The institute admin (or KMU) confirms the profile. The code may change only until it locks. */
export const profileInput = z.object({
  instituteId: z.string().min(1).max(64),
  name: z.string().trim().min(3, "Enter the institute's full name.").max(200),
  city: z.string().trim().min(2, "Enter the city.").max(80),
  status: z.enum(["constituent", "affiliated"]),
  code: codeSchema.optional(),
})
export type ProfileInput = z.infer<typeof profileInput>

export const programsInput = z
  .object({
    instituteId: z.string().min(1).max(64),
    programs: z
      .array(
        programInput.extend({
          id: z.string().max(64).optional(),
          active: z.boolean(),
        })
      )
      .max(60),
  })
  .superRefine((v, ctx) => uniqueProgramCodes(v.programs, ctx))
export type ProgramsInput = z.infer<typeof programsInput>

export const reviewInput = z.object({
  id: z.string().min(1).max(64),
  decision: z.enum(["approve", "changes", "decline"]),
  note: z.string().trim().max(1000).optional(),
})

export const STAGES = [
  "requested",
  "setting_up",
  "live",
  "suspended",
  "declined",
] as const
export type Stage = (typeof STAGES)[number]

export const INSTITUTE_PAGE_SIZE = 25

/** The KMU admin's institute list: also its URL search params. */
export const instituteListInput = z.object({
  stage: z.enum([...STAGES, "all"]).default("all"),
  q: z.string().trim().max(120).default(""),
  page: z.number().int().min(1).max(1000).default(1),
})
export type InstituteListInput = z.infer<typeof instituteListInput>

export type ProgramInput = z.infer<typeof programInput>

/** What `institutes.request` holds: the request form's extra fields, review state and setup flags. */
export type InstituteRequestDetails = {
  affiliationNumber?: string
  head?: { name: string; designation: string }
  focal?: { name: string; email: string; mobile: string }
  programs?: Array<ProgramInput>
  letterFileId?: string
  /** HMAC of the one-time link that reopens the form after KMU asks for changes. */
  changeTokenHash?: string | null
  reviewNote?: string | null
  /** The code before it was released by a decline. */
  declinedCode?: string
  profileConfirmedAt?: string
}

export type SetupCounts = {
  profileComplete: boolean
  activePrograms: number
  supervisors: number
  archiveRecords: number
}
export type ChecklistKey = "profile" | "programs" | "archive"

/** What an institute still needs before it can go live. Past theses are recommended, not required. */
export function setupChecklist(c: SetupCounts) {
  const items: Array<{ key: ChecklistKey; done: boolean; required: boolean }> =
    [
      { key: "profile", done: c.profileComplete, required: true },
      { key: "programs", done: c.activePrograms > 0, required: true },
      { key: "archive", done: c.archiveRecords > 0, required: false },
    ]
  return { items, canGoLive: items.every((i) => i.done || !i.required) }
}

/** Field errors for a set of university rules; empty when valid. */
export function validateRules(r: UniversityRules): Record<string, string> {
  const e: Record<string, string> = {}
  const between = (
    k: keyof UniversityRules,
    lo: number,
    hi: number,
    msg: string
  ) => {
    const v = r[k]
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi)
      e[k] = msg
  }
  between("warnAt", 10, 95, "Between 10 and 95.")
  if (!(r.blockAt > r.warnAt && r.blockAt <= 100))
    e.blockAt = "Must be above the warning limit and at most 100."
  between("maxStudents", 1, 50, "Between 1 and 50.")
  between("maxCoSupervisors", 0, 2, "Between 0 and 2.")
  between("groupPlaces", 1, 3, "Between 1 and 3.")
  between("keywordsMax", 1, 10, "At most 10.")
  if (!(r.keywordsMin >= 1 && r.keywordsMin <= r.keywordsMax))
    e.keywordsMin = "At least 1 and not more than the maximum."
  for (const k of [
    "coAuthorInviteDays",
    "supervisorInviteDays",
    "slipDays",
    "requestReminderDays",
  ] as const)
    between(k, 1, 60, "Between 1 and 60 days.")
  if (!(
    r.meaningFloor >= 0 &&
    r.meaningCeil <= 1 &&
    r.meaningFloor < r.meaningCeil
  ))
    e.meaningFloor = "Floor must be below ceiling, both between 0 and 1."
  return e
}
