import { z } from "zod"

const id = z.string().min(1).max(64)

/** Shorter searches would match half the university. */
export const MIN_SEARCH = 4
export const MAX_FOUND = 8

/** Letters and digits only, so dashes, slashes and spaces never matter. */
export const searchKey = (v: string) =>
  v.toUpperCase().replace(/[^A-Z0-9]/g, "")

/** Searching also works for a research not saved yet, so researchId is optional. */
export const searchCoAuthorsInput = z.object({
  researchId: id.optional(),
  query: z
    .string()
    .max(40, "Use at most 40 characters.")
    .refine(
      (v) => searchKey(v).length >= MIN_SEARCH,
      `Type at least ${MIN_SEARCH} letters or digits.`
    ),
})
export const inviteCoAuthorsInput = z.object({
  researchId: id,
  userIds: z
    .array(id)
    .min(1, "Choose at least one student.")
    .max(60, "Invite at most 60 students at a time."),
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
  name: string
  instituteId: string
  instituteName: string
  inActiveResearch: boolean
  alreadyInThisTeam: boolean
}

export type InviteResult =
  | "ready"
  | "cross_institute"
  | "in_other_research"
  | "already_in_team"
  | "is_you"
  | "team_full"

/** Students that can be invited: at once, or after both institute admins agree. */
export const invitable = (result: InviteResult) =>
  result === "ready" || result === "cross_institute"

/** What inviting this student would do now, with the words shown next to their name. */
export function checkInvite(
  s: CandidateStudent,
  team: {
    leadUserId: string
    leadInstituteId: string
    placesLeft: number
    maxStudents: number
  }
): { result: InviteResult; note: string } {
  if (s.userId === team.leadUserId)
    return { result: "is_you", note: "This is you." }
  if (s.alreadyInThisTeam)
    return { result: "already_in_team", note: "Already in this team." }
  if (s.inActiveResearch)
    return {
      result: "in_other_research",
      note: "Already in another active research.",
    }
  if (team.placesLeft <= 0)
    return {
      result: "team_full",
      note: `The team is full (${team.maxStudents} students).`,
    }
  return s.instituteId === team.leadInstituteId
    ? { result: "ready", note: "Ready to invite." }
    : {
        result: "cross_institute",
        note: `From ${s.instituteName}. Both institute admins must agree.`,
      }
}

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
