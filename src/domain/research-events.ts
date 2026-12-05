type EventValue =
  string | number | boolean | null | Array<string> | Record<string, string>
export type EventData = Record<string, EventValue>

/** One changed field of an edit, as the history shows it. */
export type FieldChange = { field: string; before: string; after: string }

/** The before and after of each field an "edited" event records. */
export function fieldChanges(d: EventData | null): Array<FieldChange> {
  const fields = Array.isArray(d?.fields) ? d.fields : []
  const side = (k: "before" | "after") => {
    const v = d?.[k]
    return v && typeof v === "object" && !Array.isArray(v) ? v : {}
  }
  const before = side("before")
  const after = side("after")
  return fields
    .filter((f) => f in before || f in after)
    .map((field) => ({
      field,
      before: before[field] ?? "",
      after: after[field] ?? "",
    }))
}

export type ResearchEvent = {
  kind: string
  data: EventData | null
  actorName: string | null
}

const name = (d: EventData) => String(d.name ?? "a student")

/** One line of a research's history, in the design system voice. */
export function eventLine(e: ResearchEvent): string {
  const who = e.actorName ?? "Someone"
  const d = e.data ?? {}
  switch (e.kind) {
    case "created":
      return "Idea saved as a draft"
    case "edited":
      return "Draft edited"
    case "sent":
      return d.afterRevision
        ? "Revised title sent back to the supervisor"
        : "Sent to the supervisor"
    case "withdrawn":
      return "Request withdrawn"
    case "student_confirmed":
      return d.name
        ? `${who} confirmed ${name(d)}`
        : `${who} confirmed the student`
    case "accepted":
      return `${who} accepted the request`
    case "declined":
      return `${who} declined the request`
    case "revision_requested":
      return `${who} asked for a revision`
    case "permission_granted":
      return `${who} gave permission despite the similarity`
    case "approved":
      return `Research ID ${String(d.researchCode ?? "")} issued`
    case "rejected":
      return `${who} did not approve the title`
    case "co_author_invited":
      return d.crossInstitute
        ? `${who} invited ${name(d)}, waiting for both institute admins`
        : `${who} invited ${name(d)}`
    case "co_author_joined":
      return `${who} joined the team`
    case "co_author_declined":
      return `${who} declined the invitation`
    case "member_removed":
      return `${who} removed ${name(d)} from the team`
    case "member_left":
      return `${who} left the team`
    case "invitation_expired":
      return `${name(d)}'s invitation expired`
    case "cross_institute_approved":
      return `${who} agreed to ${name(d)} joining from another institute`
    case "co_supervisor_added":
      return `${name(d)} joined as co-supervisor`
    case "co_supervisor_removed":
      return `${who} removed the co-supervisor`
    case "co_supervisor_requested":
      return `${who} asked the institute admin to approve ${name(d)} as co-supervisor`
    case "co_supervisor_refused":
      return `${who} did not approve ${name(d)} as co-supervisor`
    case "cross_institute_refused":
      return `${who} did not agree to ${name(d)} joining from another institute`
    default:
      return e.kind
  }
}
