import type { UniversityRules } from "@/domain/rules"

type Key = keyof UniversityRules

/** A rule row on the rules page: which values it edits, how it reads and what it means. */
export type RuleRow = {
  id: string
  label: string
  keys: Array<Key>
  value: (r: UniversityRules) => string
  meaning: (r: UniversityRules) => string
}

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`

export const RULE_ROWS: Array<RuleRow> = [
  {
    id: "similarity",
    label: "Similarity limits",
    keys: ["warnAt", "blockAt"],
    value: (r) => `${r.warnAt}% · ${r.blockAt}%`,
    meaning: (r) =>
      `Warning from ${r.warnAt}%. Blocked from ${r.blockAt}% unless the main supervisor allows it.`,
  },
  {
    id: "students",
    label: "Students per thesis",
    keys: ["maxStudents"],
    value: (r) => `Up to ${r.maxStudents}`,
    meaning: (r) =>
      r.maxStudents === 1
        ? "One student per thesis."
        : `One lead author and up to ${r.maxStudents - 1} co-authors.`,
  },
  {
    id: "cosupervisors",
    label: "Co-supervisors per thesis",
    keys: ["maxCoSupervisors"],
    value: (r) => String(r.maxCoSupervisors),
    meaning: () =>
      "From KMU, or from outside after the institute admin approves.",
  },
  {
    id: "places",
    label: "Places taken by a group",
    keys: ["groupPlaces"],
    value: (r) => String(r.groupPlaces),
    meaning: (r) =>
      r.groupPlaces === 1
        ? "A group thesis counts once toward the supervisor's places."
        : `A group thesis takes ${r.groupPlaces} of the supervisor's places.`,
  },
  {
    id: "keywords",
    label: "Keywords per title",
    keys: ["keywordsMin", "keywordsMax"],
    value: (r) => `${r.keywordsMin} to ${r.keywordsMax}`,
    meaning: () => "Students add keywords so others can find the research.",
  },
  {
    id: "pdf",
    label: "Full thesis PDFs",
    keys: ["pdfAccess"],
    value: (r) => (r.pdfAccess === "public" ? "Everyone" : "KMU users"),
    meaning: (r) =>
      r.pdfAccess === "public"
        ? "Anyone with the link can download a thesis PDF."
        : "Signed-in students and staff of any KMU institute.",
  },
  {
    id: "slips",
    label: "Sign-in slips work for",
    keys: ["slipDays"],
    value: (r) => days(r.slipDays),
    meaning: () => "After that the one-time password stops working.",
  },
  {
    id: "invites",
    label: "Invitations work for",
    keys: ["supervisorInviteDays", "coAuthorInviteDays"],
    value: (r) =>
      `${days(r.supervisorInviteDays)} · ${days(r.coAuthorInviteDays)}`,
    meaning: () => "Staff invitation links, then co-author invitations.",
  },
  {
    id: "reminders",
    label: "Request reminder after",
    keys: ["requestReminderDays"],
    value: (r) => days(r.requestReminderDays),
    meaning: () => "Supervisors get a reminder about requests left waiting.",
  },
]

export const RULE_LABELS: Record<Key, string> = {
  warnAt: "warning limit",
  blockAt: "block limit",
  maxStudents: "students per thesis",
  maxCoSupervisors: "co-supervisors per thesis",
  groupPlaces: "places taken by a group",
  coAuthorInviteDays: "co-author invitation days",
  supervisorInviteDays: "staff invitation days",
  slipDays: "slip days",
  requestReminderDays: "request reminder days",
  pdfAccess: "PDF access",
  keywordsMin: "fewest keywords",
  keywordsMax: "most keywords",
  meaningFloor: "meaning floor",
  meaningCeil: "meaning ceiling",
}

/** Field labels in the change dialog. */
export const FIELD_LABELS: Partial<Record<Key, string>> = {
  warnAt: "Warning from (%)",
  blockAt: "Blocked from (%)",
  maxStudents: "Students per thesis",
  maxCoSupervisors: "Co-supervisors",
  groupPlaces: "Places per group",
  keywordsMin: "Fewest keywords",
  keywordsMax: "Most keywords",
  slipDays: "Days",
  supervisorInviteDays: "Staff invitations (days)",
  coAuthorInviteDays: "Co-author invitations (days)",
  requestReminderDays: "Days",
  pdfAccess: "Who can download",
}

const PDF = { kmu_users: "KMU users", public: "everyone" }
export const showValue = (key: Key, v: UniversityRules[Key]) =>
  key === "pdfAccess" ? PDF[v as UniversityRules["pdfAccess"]] : String(v)
