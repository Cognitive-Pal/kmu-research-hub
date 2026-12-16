import { z } from "zod"
import { turnstileToken } from "./human-check"

export const PEOPLE_PAGE_SIZE = 20
export const PEOPLE_TABS = ["students", "supervisors"] as const
export type PeopleTab = (typeof PEOPLE_TABS)[number]

const idList = z.array(z.string().max(64)).max(20).optional()

/** The directory's URL search params. Interest and skill filters hold tag ids and combine with AND. */
export const peopleQuery = z.object({
  tab: z.enum(PEOPLE_TABS).default("students"),
  q: z
    .string()
    .max(120)
    .transform((s) => s.trim() || undefined)
    .optional(),
  interest: idList,
  skill: idList,
  institute: z.array(z.string().max(20)).max(20).optional(),
  page: z.number().int().min(1).max(500).optional(),
})
export type PeopleQuery = z.infer<typeof peopleQuery>

/** A directory row as the repo returns it. It carries private fields, so it never leaves the server. */
export type PersonRow = {
  userId: string
  name: string
  email: string
  mobile: string | null
  cnic: string | null
  enrollmentNo: string | null
  registrationNo: string | null
  institute: string
  program: string | null
  semester: number | null
  designation: string | null
  interests: Array<string>
  skills: Array<string>
}

export type PersonCard = {
  id: string
  name: string
  institute: string
  line: string
  interests: Array<string>
  skills: Array<string>
}

/** The only shape a person takes on the public page (spec section 4). */
export function toPersonCard(r: PersonRow): PersonCard {
  const line =
    r.designation ??
    [r.program, r.semester ? `Semester ${r.semester}` : null]
      .filter(Boolean)
      .join(" · ")
  return {
    id: r.userId,
    name: r.name,
    institute: r.institute,
    line,
    interests: r.interests,
    skills: r.skills,
  }
}

export const CONTACT_LIMITS = {
  perIpPerHour: 5,
  perRecipientPerDay: 10,
  keepDays: 90,
} as const

export const MESSAGE_MAX = 2000

export const contactInput = z.object({
  recipientId: z.string().min(1).max(64),
  senderName: z.string().trim().min(2, "Enter your name.").max(120),
  senderEmail: z.email("Enter a valid email address.").max(254),
  subject: z
    .string()
    .trim()
    .min(3, "Enter a subject.")
    .max(120, "Keep the subject under 120 characters."),
  message: z
    .string()
    .trim()
    .min(20, "Write at least 20 characters.")
    .max(MESSAGE_MAX, "Keep the message under 2,000 characters."),
  turnstileToken,
})
export type ContactInput = z.infer<typeof contactInput>
