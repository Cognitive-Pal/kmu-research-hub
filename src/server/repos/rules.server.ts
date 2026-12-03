import { eq } from "drizzle-orm"
import { DEFAULT_RULES } from "@/domain/rules"
import { universityRules } from "../db/schema.server"
import type { UniversityRules } from "@/domain/rules"
import type { Executor } from "../db/client.server"

export async function getRules(ex: Executor): Promise<UniversityRules> {
  const [row] = await ex
    .select({ rules: universityRules.rules })
    .from(universityRules)
    .where(eq(universityRules.id, "current"))
  return { ...DEFAULT_RULES, ...row?.rules }
}
