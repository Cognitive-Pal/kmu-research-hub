import { desc, eq, sql } from "drizzle-orm"
import { DEFAULT_RULES } from "@/domain/rules"
import { newId } from "@/domain/ids"
import { profiles, ruleVersions, universityRules } from "../db/schema.server"
import type { Executor } from "../db/client.server"
import type { UniversityRules } from "@/domain/rules"

export async function getRules(ex: Executor): Promise<UniversityRules> {
  return (await getRulesRow(ex)).rules
}

/** The current rules with their version; defaults fill any rule added since the row was written. */
export async function getRulesRow(ex: Executor) {
  const [row] = await ex
    .select()
    .from(universityRules)
    .where(eq(universityRules.id, "current"))
  return {
    rules: { ...DEFAULT_RULES, ...row?.rules },
    version: row?.version ?? 0,
    updatedAt: row?.updatedAt ?? null,
    updatedBy: row?.updatedBy ?? null,
  }
}

/**
 * Writes the new rules only if the stored version is still `expectedVersion`.
 * Returns the new version, or null when someone else changed the rules first.
 */
export async function replaceRules(
  ex: Executor,
  r: { rules: UniversityRules; expectedVersion: number; by: string }
): Promise<number | null> {
  const at = new Date()
  const next = r.expectedVersion + 1
  const rows = await ex
    .insert(universityRules)
    .values({
      id: "current",
      rules: r.rules,
      version: next,
      updatedAt: at,
      updatedBy: r.by,
    })
    .onConflictDoUpdate({
      target: universityRules.id,
      set: { rules: r.rules, version: next, updatedAt: at, updatedBy: r.by },
      setWhere: sql`${universityRules.version} = ${r.expectedVersion}`,
    })
    .returning({ version: universityRules.version })
  return rows[0]?.version ?? null
}

export async function insertRuleVersion(
  ex: Executor,
  v: { version: number; rules: UniversityRules; note: string; by: string }
) {
  await ex.insert(ruleVersions).values({
    id: newId("rv"),
    version: v.version,
    rules: v.rules,
    note: v.note,
    createdAt: new Date(),
    createdBy: v.by,
  })
}

/** The latest versions, newest first, with who made each. */
export function recentRuleVersions(ex: Executor, limit: number) {
  return ex
    .select({
      version: ruleVersions.version,
      rules: ruleVersions.rules,
      note: ruleVersions.note,
      createdAt: ruleVersions.createdAt,
      by: profiles.fullName,
    })
    .from(ruleVersions)
    .leftJoin(profiles, eq(profiles.id, ruleVersions.createdBy))
    .orderBy(desc(ruleVersions.version))
    .limit(limit)
}
