import { z } from "zod"
import type { UniversityRules } from "./rules"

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

/** A student has at most one research in these stages. */
export const ACTIVE_STAGES: Array<Stage> = [
  "draft",
  "awaiting_supervisor",
  "accepted",
  "revision",
  "title_approved",
]

/**
 * Submitted research the check compares against (archive rows are compared whatever their stage).
 * The public library shows the same research, from the moment it is sent to a supervisor.
 */
export const COMPARED_STAGES: Array<Stage> = [
  "awaiting_supervisor",
  "accepted",
  "revision",
  "title_approved",
  "completed",
]

/** Research a supervisor has approved. Archive records count as verified too. */
export const VERIFIED_STAGES: Array<Stage> = ["title_approved", "completed"]

export const isVerified = (r: {
  stage: Stage
  source: "submitted" | "archive"
}) => r.source === "archive" || VERIFIED_STAGES.includes(r.stage)

const NEXT: Record<Stage, Array<Stage>> = {
  draft: ["awaiting_supervisor", "withdrawn"],
  // Back to draft when the supervisor declines or the student withdraws the request.
  awaiting_supervisor: ["accepted", "draft", "withdrawn"],
  accepted: ["title_approved", "revision", "rejected", "withdrawn"],
  revision: ["accepted", "withdrawn"],
  title_approved: ["completed"],
  rejected: [],
  withdrawn: [],
  completed: [],
}

export const canTransition = (from: Stage, to: Stage) => NEXT[from].includes(to)

/** CODE-PROG-YYYY-NNN, with at least three digits. */
export const formatResearchId = (
  instituteCode: string,
  programCode: string,
  year: number,
  n: number
) => `${instituteCode}-${programCode}-${year}-${String(n).padStart(3, "0")}`

export const researchInput = (
  rules: Pick<UniversityRules, "keywordsMin" | "keywordsMax">
) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(10, "Use at least 10 characters.")
      .max(300, "Use at most 300 characters."),
    keywords: z
      .array(
        z
          .string()
          .trim()
          .min(2, "Each keyword needs at least 2 characters.")
          .max(40, "Keep each keyword under 40 characters.")
      )
      .min(rules.keywordsMin, `Add at least ${rules.keywordsMin} keywords.`)
      .max(rules.keywordsMax, `Use at most ${rules.keywordsMax} keywords.`)
      .refine(
        (k) => new Set(k.map((x) => x.toLowerCase())).size === k.length,
        "Use each keyword only once."
      ),
    abstract: z
      .string()
      .trim()
      .min(50, "Write at least 50 characters.")
      .max(2000, "Use at most 2,000 characters."),
  })

const id = z.string().min(1).max(64)
const keywordList = z.array(z.string().max(40)).max(20)

/** What the browser sends to save a draft. Lengths and keyword limits are checked by the service against the rules. */
export const draftInput = z.object({
  researchId: id.optional(),
  title: z.string().max(300),
  keywords: keywordList,
  abstract: z.string().max(2000),
  expectedVersion: z.number().int().positive().optional(),
})
export const checkInput = z.object({
  researchId: id.optional(),
  title: z.string().max(300),
  keywords: keywordList,
})
export const sendInput = z.object({ researchId: id, supervisorId: id })
export const researchRef = z.object({ researchId: id })
