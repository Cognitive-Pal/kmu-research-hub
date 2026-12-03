export const RESEARCH_STAGES = [
  "draft",
  "awaiting_supervisor",
  "accepted",
  "revision",
  "title_approved",
  "rejected",
  "withdrawn",
  "completed",
] as const
export type Stage = (typeof RESEARCH_STAGES)[number]
