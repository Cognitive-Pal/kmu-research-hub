import { requireRole } from "@/domain/authz"
import { validateRules } from "@/domain/institutes"
import { DEFAULT_RULES, ruleChanges } from "@/domain/rules"
import { AppError } from "@/lib/app-error"
import { writeAudit } from "../repos/audit.server"
import {
  getRulesRow,
  insertRuleVersion,
  recentRuleVersions,
  replaceRules,
} from "../repos/rules.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { UpdateRulesInput } from "@/domain/rules"

type RulesRow = Awaited<ReturnType<typeof getRulesRow>>

const TTL_MS = 60_000
let cached: { row: RulesRow; at: number } | undefined

/** The current rules. Public. Kept for 60 s in the isolate; a change here clears it at once. */
export async function readRules(deps: Deps): Promise<RulesRow> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.row
  const row = await getRulesRow(deps.db)
  cached = { row, at: Date.now() }
  return row
}

const STALE =
  "Someone else changed the rules a moment ago. Reload and try again."

/** KMU changes rules. Applies to new research only; every change is kept with its note. */
export async function updateRules(
  deps: Deps,
  viewer: Viewer,
  input: UpdateRulesInput
): Promise<{ version: number }> {
  requireRole(viewer, "kmu_admin")
  const current = await getRulesRow(deps.db)
  if (current.version !== input.expectedVersion)
    throw new AppError("CONFLICT", STALE)
  const rules = { ...current.rules, ...input.patch }
  const issues = validateRules(rules)
  if (Object.keys(issues).length)
    throw new AppError("VALIDATION", "Check the highlighted values.", issues)
  const changes = ruleChanges(current.rules, rules)
  if (!changes.length)
    throw new AppError("VALIDATION", "Nothing changed.", {
      _: "Nothing changed.",
    })
  const version = await deps.db.transaction(async (tx) => {
    const v = await replaceRules(tx, {
      rules,
      expectedVersion: input.expectedVersion,
      by: viewer.userId,
    })
    if (v === null) throw new AppError("CONFLICT", STALE)
    await insertRuleVersion(tx, {
      version: v,
      rules,
      note: input.note,
      by: viewer.userId,
    })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "rules.updated",
      subjectType: "rules",
      subjectId: "current",
      data: { version: v, note: input.note, changes },
    })
    return v
  })
  cached = undefined
  return { version }
}

/** The last 20 changes: who, when, the note and what changed. KMU only. */
export async function ruleHistory(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "kmu_admin")
  // One extra row so the oldest shown version can be compared with the one before it.
  const rows = await recentRuleVersions(deps.db, 21)
  return rows.slice(0, 20).map((r, i) => ({
    version: r.version,
    note: r.note,
    at: r.createdAt,
    by: r.by,
    changes: ruleChanges(
      { ...DEFAULT_RULES, ...rows[i + 1]?.rules },
      { ...DEFAULT_RULES, ...r.rules }
    ),
  }))
}
