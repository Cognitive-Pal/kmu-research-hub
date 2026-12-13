import { z } from "zod"
import { normaliseEnrollment } from "./text"

const id = z.string().min(1).max(64)

export const inviteNumbersInput = z.object({
  researchId: id,
  numbers: z
    .array(
      z.string().trim().max(40, "Put each enrollment number on its own line.")
    )
    .min(1, "Paste at least one enrollment number.")
    .max(60, "Paste at most 60 numbers at a time."),
})
/** Checking numbers also works on a research not saved yet, so researchId is optional. */
export const checkNumbersInput = inviteNumbersInput.extend({
  researchId: id.optional(),
})
export const respondInput = z.object({
  memberId: id,
  answer: z.enum(["join", "decline"]),
})
export const memberInput = z.object({ memberId: id })
export const crossInstituteInput = z.object({
  memberId: id,
  decision: z.enum(["approve", "refuse"]),
  // An empty note is no note.
  note: z
    .string()
    .trim()
    .max(500, "Use at most 500 characters.")
    .optional()
    .transform((v) => v || undefined),
})

export type CandidateStudent = {
  userId: string
  enrollmentNo: string
  name: string
  instituteId: string
  instituteName: string
  inActiveResearch: boolean
  alreadyInThisTeam: boolean
  programName: string
  batch: string | null
}

export type InviteResult =
  | "ready"
  | "cross_institute"
  | "not_found"
  | "in_other_research"
  | "already_in_team"
  | "is_you"
  | "team_full"

export type InviteCheck = {
  enrollmentNo: string
  result: InviteResult
  userId?: string
  name?: string
  note: string
}

/**
 * Explains every pasted enrollment number, in the order pasted and without repeats.
 * Places are spent on `ready` and `cross_institute` in order; once they run out the rest are `team_full`.
 */
export function checkInvites(input: {
  leadUserId: string
  leadInstituteId: string
  placesLeft: number
  maxStudents: number
  numbers: Array<string>
  found: Array<CandidateStudent>
}): Array<InviteCheck> {
  // Enrollment numbers are unique per institute; on a clash the lead's institute wins.
  const byNumber = new Map<string, CandidateStudent>()
  for (const s of input.found) {
    const key = normaliseEnrollment(s.enrollmentNo)
    if (!byNumber.has(key) || s.instituteId === input.leadInstituteId)
      byNumber.set(key, s)
  }
  const numbers = [...new Set(input.numbers.map(normaliseEnrollment))].filter(
    Boolean
  )
  let places = input.placesLeft

  return numbers.map((enrollmentNo): InviteCheck => {
    const s = byNumber.get(enrollmentNo)
    const check = (result: InviteResult, note: string): InviteCheck => ({
      enrollmentNo,
      result,
      ...(s && { userId: s.userId, name: s.name }),
      note,
    })
    if (!s) return check("not_found", "No student with this number.")
    if (s.userId === input.leadUserId)
      return check("is_you", "This is your own number.")
    if (s.alreadyInThisTeam)
      return check("already_in_team", "Already in this team.")
    if (s.inActiveResearch)
      return check("in_other_research", "Already in another active research.")
    if (places <= 0)
      return check(
        "team_full",
        `The team is full (${input.maxStudents} students).`
      )
    places -= 1
    return s.instituteId === input.leadInstituteId
      ? check("ready", "Ready to invite.")
      : check(
          "cross_institute",
          `From ${s.instituteName}. Both institute admins must agree.`
        )
  })
}

/** Enrollment numbers pasted one per line, comma or tab separated (an Excel column works). */
export const splitNumbers = (text: string): Array<string> =>
  text
    .split(/[\n\r,;\t]+/)
    .map((n) => n.trim())
    .filter(Boolean)

/** "A", "A and B", "A, B and C"; past three names, "A and 17 others". */
export function listNames(names: Array<string>): string {
  if (names.length <= 1) return names[0] ?? ""
  if (names.length > 3) return `${names[0]} and ${names.length - 1} others`
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

const CITED_AUTHORS = 6

export function formatCitation(r: {
  authors: Array<string>
  year: number
  title: string
  researchCode: string | null
  instituteName: string
}): string {
  const authors =
    r.authors.length > CITED_AUTHORS
      ? [...r.authors.slice(0, CITED_AUTHORS), "et al."]
      : r.authors
  const title = r.title.trim().replace(/\.+$/, "")
  const code = r.researchCode ? ` ${r.researchCode}.` : ""
  return `${authors.join(", ")} (${r.year}). ${title}. Research Hub, Khyber Medical University (${r.instituteName}).${code}`
}

const COUNT_WORDS = ["", "one", "two", "three", "four", "five", "six"]

/** Groups names by a value, biggest group first; members without the value are left out. */
function groupBy<T>(items: Array<T>, key: (t: T) => string | null) {
  const groups = new Map<string, Array<T>>()
  for (const item of items) {
    const k = key(item)
    if (k) groups.set(k, [...(groups.get(k) ?? []), item])
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length)
}

type MixMember = { name: string; programName: string; batch: string | null }

/** Tells the supervisor who sits outside the main program or batch; null when everyone shares both. */
export function mixNote(
  members: Array<MixMember>
): { title: string; body: string } | null {
  const programs = groupBy(members, (m) => m.programName)
  const batches = groupBy(members, (m) => m.batch)
  if (programs.length <= 1 && batches.length <= 1) return null
  const who = (ms: Array<MixMember>) =>
    `${listNames(ms.map((m) => m.name))} ${ms.length === 1 ? "is" : "are"}`
  const otherPrograms = programs.slice(1)
  const otherBatches = batches.slice(1)
  const names = (ms: Array<MixMember>) => ms.map((m) => m.name).join("|")
  // The same students outside both: say it once.
  const sameStudents =
    otherPrograms.length === 1 &&
    otherBatches.length === 1 &&
    names(otherPrograms[0]![1]) === names(otherBatches[0]![1])
  const body = sameStudents
    ? `${who(otherPrograms[0]![1])} in ${otherPrograms[0]![0]}, ${otherBatches[0]![0]} batch.`
    : [
        ...otherPrograms.map(([p, ms]) => `${who(ms)} in ${p}.`),
        ...otherBatches.map(([b, ms]) => `${who(ms)} in the ${b} batch.`),
      ].join(" ")
  const counted = (n: number, noun: string) => `${COUNT_WORDS[n] ?? n} ${noun}`
  const title =
    programs.length > 1 && batches.length > 1
      ? "This group mixes programs and batches"
      : programs.length > 1
        ? `This group mixes ${counted(programs.length, "programs")}`
        : `This group mixes ${counted(batches.length, "batches")}`
  return { title, body }
}
