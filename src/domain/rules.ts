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
