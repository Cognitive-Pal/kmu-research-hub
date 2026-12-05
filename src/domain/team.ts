import { normaliseEnrollment } from "./text"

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
  const byNumber = new Map(
    input.found.map((s) => [normaliseEnrollment(s.enrollmentNo), s])
  )
  const numbers = [...new Set(input.numbers.map(normaliseEnrollment))].filter(
    Boolean
  )
  let places = input.placesLeft

  return numbers.map((enrollmentNo): InviteCheck => {
    const s = byNumber.get(enrollmentNo)
    const check = (result: InviteResult, note: string): InviteCheck => ({
      enrollmentNo,
      result,
      ...(s && { name: s.name }),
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

const distinct = (values: Array<string | null>) => [
  ...new Set(values.filter((v): v is string => Boolean(v))),
]

/** Tells the supervisor when a team mixes programs or batches; null when everyone shares both. */
export function mixNote(
  members: Array<{ programName: string; batch: string | null }>
): string | null {
  const programs = distinct(members.map((m) => m.programName))
  const batches = distinct(members.map((m) => m.batch))
  if (programs.length <= 1 && batches.length <= 1) return null
  return `Programs: ${programs.join(", ")} · Batches: ${batches.join(", ")}`
}
