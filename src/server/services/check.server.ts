import { eq } from "drizzle-orm"
import { hasRole } from "@/domain/authz"
import { pickClientRules } from "@/domain/rules"
import { newId } from "@/domain/ids"
import { scoreCandidates } from "@/domain/scoring"
import { normaliseTitle } from "@/domain/text"
import { AppError } from "@/lib/app-error"
import { research, similarityChecks } from "../db/schema.server"
import { isResearchMember } from "../repos/research.server"
import { embeddingText, findCandidates } from "../repos/similarity.server"
import { readRules } from "./rules.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { MatchView } from "@/domain/scoring"
import type { Band } from "@/domain/similarity-bands"

const SHORT_TITLE = "Use at least 10 characters."

async function embedOrNull(deps: Deps, text: string) {
  try {
    const [embedding] = await deps.ports.embedder.embed([text])
    return embedding ?? null
  } catch (e) {
    // The meaning layer is skipped, never the whole check; the stored check records it.
    console.error("[check] embedding failed:", e)
    return null
  }
}

/**
 * Compares a title with every compared record and stores the result (append-only).
 * With `researchId`, the viewer must be a member and the research points at this check.
 */
export async function runCheck(
  deps: Deps,
  viewer: Viewer,
  input: { researchId: string | null; title: string; keywords: Array<string> }
) {
  if (!hasRole(viewer, "student"))
    throw new AppError("FORBIDDEN", "Only students check titles.")
  if (
    input.researchId &&
    !(await isResearchMember(deps.db, input.researchId, viewer.userId))
  )
    throw new AppError("FORBIDDEN", "You do not have access to this research.")
  const title = input.title.trim()
  if (title.length < 10)
    throw new AppError("VALIDATION", SHORT_TITLE, { title: SHORT_TITLE })

  const { rules, version } = await readRules(deps)
  const titleNorm = normaliseTitle(title)
  const embedding = await embedOrNull(
    deps,
    embeddingText(title, input.keywords)
  )
  const meaningSkipped = embedding === null

  return deps.db.transaction(async (tx) => {
    const candidates = await findCandidates(tx, {
      titleNorm,
      embedding,
      excludeId: input.researchId,
    })
    const scored = scoreCandidates(titleNorm, candidates, rules)
    const checkId = newId("chk")
    const at = new Date()
    await tx.insert(similarityChecks).values({
      id: checkId,
      researchId: input.researchId,
      userId: viewer.userId,
      titleChecked: title,
      keywordsChecked: input.keywords,
      overall: scored.overall,
      band: scored.band,
      matches: scored.matches,
      rulesVersion: version,
      meaningSkipped,
      createdAt: at,
    })
    if (input.researchId)
      await tx
        .update(research)
        .set({ latestCheckId: checkId, updatedAt: at })
        .where(eq(research.id, input.researchId))
    return toCheckView({
      id: checkId,
      overall: scored.overall,
      band: scored.band,
      matches: scored.matches,
      meaningSkipped,
      createdAt: at,
    })
  })
}

/** "Test title similarity": the same check with no research attached, plus the rules that place it in a band. */
export async function testTitle(
  deps: Deps,
  viewer: Viewer,
  input: { title: string; keywords: Array<string> }
) {
  const check = await runCheck(deps, viewer, { researchId: null, ...input })
  const { rules } = await readRules(deps)
  return { ...check, rules: pickClientRules(rules) }
}

/** A stored check as screens show it. */
export const toCheckView = (c: {
  id: string
  overall: number
  band: Band
  matches: Array<MatchView>
  meaningSkipped: boolean
  createdAt: Date
}) => ({
  checkId: c.id,
  overall: c.overall,
  band: c.band,
  matches: c.matches,
  meaningSkipped: c.meaningSkipped,
  at: c.createdAt,
})
export type CheckView = ReturnType<typeof toCheckView>
