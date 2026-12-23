import { requireRole } from "@/domain/authz"
import { assignCodes, codeFromShortName } from "@/domain/institute-list"
import { addInstituteInput } from "@/domain/institutes"
import { instituteNamesAndCodes } from "../repos/institutes.server"
import { addInstitute } from "./institutes.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { ListedInstitute } from "@/domain/institute-list"

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Adds every institute of KMU's published list that Research Hub does not have yet, in setup
 * and without an admin. An institute counts as there when its name matches, or its code and city
 * do (the pilot institutes were added under shorter names). Safe to run again.
 */
export async function seedInstituteList(
  deps: Deps,
  actor: Viewer,
  list: Array<ListedInstitute>
): Promise<{ added: Array<{ code: string; name: string }>; kept: number }> {
  requireRole(actor, "kmu_admin")
  const existing = await instituteNamesAndCodes(deps.db)
  const isIn = (r: ListedInstitute) =>
    existing.some(
      (e) =>
        same(e.name, r.name) ||
        (e.code === codeFromShortName(r.shortName) && same(e.city, r.city))
    )
  const missing = list.filter((r) => !isIn(r))
  const added = []
  for (const r of assignCodes(
    missing,
    existing.map((e) => e.code)
  )) {
    const input = addInstituteInput.parse({
      name: r.name,
      code: r.code,
      status: r.status,
      city: r.city,
    })
    await addInstitute(deps, actor, input)
    added.push({ code: input.code, name: input.name })
  }
  return { added, kept: list.length - missing.length }
}
