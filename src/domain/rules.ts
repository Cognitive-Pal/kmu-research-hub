import { z } from "zod"

export type UniversityRules = {
  warnAt: number
  blockAt: number
  maxStudents: number
  maxCoSupervisors: number
  groupPlaces: number
  coAuthorInviteDays: number
  supervisorInviteDays: number
  slipDays: number
  requestReminderDays: number
  pdfAccess: "kmu_users" | "public"
  keywordsMin: number
  keywordsMax: number
  meaningFloor: number
  meaningCeil: number
}

export const DEFAULT_RULES: UniversityRules = {
  warnAt: 50,
  blockAt: 80,
  maxStudents: 20,
  maxCoSupervisors: 1,
  groupPlaces: 1,
  coAuthorInviteDays: 7,
  supervisorInviteDays: 7,
  slipDays: 14,
  requestReminderDays: 7,
  pdfAccess: "kmu_users",
  keywordsMin: 3,
  keywordsMax: 6,
  meaningFloor: 0.55,
  meaningCeil: 0.92,
}

const int = (lo: number, hi: number) => z.number().int().min(lo).max(hi)

/** One rule value each; validateRules checks how they fit together. */
export const rulesPatch = z
  .object({
    warnAt: int(0, 100),
    blockAt: int(0, 100),
    maxStudents: int(1, 50),
    maxCoSupervisors: int(0, 2),
    groupPlaces: int(1, 3),
    coAuthorInviteDays: int(1, 60),
    supervisorInviteDays: int(1, 60),
    slipDays: int(1, 60),
    requestReminderDays: int(1, 60),
    pdfAccess: z.enum(["kmu_users", "public"]),
    keywordsMin: int(1, 10),
    keywordsMax: int(1, 10),
    meaningFloor: z.number().min(0).max(1),
    meaningCeil: z.number().min(0).max(1),
  })
  .partial()

export const updateRulesInput = z.object({
  patch: rulesPatch,
  note: z
    .string()
    .trim()
    .min(5, "Say why, in a few words.")
    .max(300, "Keep the note under 300 characters."),
  expectedVersion: z.number().int().min(0),
})
export type UpdateRulesInput = z.infer<typeof updateRulesInput>

export type RuleChange = {
  key: keyof UniversityRules
  from: UniversityRules[keyof UniversityRules]
  to: UniversityRules[keyof UniversityRules]
}

/** The rules whose value differs between two versions. */
export function ruleChanges(
  before: UniversityRules,
  after: UniversityRules
): Array<RuleChange> {
  return (Object.keys(after) as Array<keyof UniversityRules>)
    .filter((k) => before[k] !== after[k])
    .map((key) => ({ key, from: before[key], to: after[key] }))
}

/** The rules the browser needs for bands and keyword limits. */
export const pickClientRules = (r: UniversityRules) => ({
  warnAt: r.warnAt,
  blockAt: r.blockAt,
  keywordsMin: r.keywordsMin,
  keywordsMax: r.keywordsMax,
  maxStudents: r.maxStudents,
})
export type ClientRules = ReturnType<typeof pickClientRules>
