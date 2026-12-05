export type EventData = Record<string, string | number | boolean | null>

export type ResearchEvent = {
  kind: string
  data: EventData | null
  actorName: string | null
}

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
      return `${who} confirmed the student`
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
    default:
      return e.kind
  }
}
