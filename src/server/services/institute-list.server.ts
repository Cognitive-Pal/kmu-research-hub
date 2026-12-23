import { requireRole } from "@/domain/authz"
import { assignCodes, codeFromShortName } from "@/domain/institute-list"
import { addInstituteInput } from "@/domain/institutes"
import {
  instituteNamesAndCodes,
  institutePrograms,
} from "../repos/institutes.server"
import { addInstitute } from "./institutes.server"
import { savePrograms } from "./institutes-setup.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { ListedInstitute } from "@/domain/institute-list"

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Adds every institute of KMU's published list that Research Hub does not have yet, in setup
 * and without an admin, then each listed BS program an institute does not have yet (by code).
 * An institute counts as there when its name matches, or its code and city do (the pilot
 * institutes were added under shorter names). Safe to run again: nothing that exists changes.
 */
export async function seedInstituteList(
  deps: Deps,
  actor: Viewer,
  list: Array<ListedInstitute>
): Promise<{
  added: Array<{ code: string; name: string }>
  kept: number
  programsAdded: number
}> {
  requireRole(actor, "kmu_admin")
  const existing = await instituteNamesAndCodes(deps.db)
  const idOf = (r: ListedInstitute) =>
    existing.find(
      (e) =>
        same(e.name, r.name) ||
        (e.code === codeFromShortName(r.shortName) && same(e.city, r.city))
    )?.id
  const ids = new Map(list.map((r) => [r, idOf(r)]))
  const missing = list.filter((r) => !ids.get(r))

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
    const { instituteId } = await addInstitute(deps, actor, input)
    ids.set(r, instituteId)
    added.push({ code: input.code, name: input.name })
  }

  let programsAdded = 0
  for (const [r, instituteId] of ids) {
    if (!instituteId || !r.programs.length) continue
    const have = new Set(
      (await institutePrograms(deps.db, instituteId)).map((p) => p.code)
    )
    const fresh = r.programs.filter((p) => !have.has(p.code))
    if (!fresh.length) continue
    await savePrograms(deps, actor, {
      instituteId,
      programs: fresh.map((p) => ({ ...p, active: true })),
    })
    programsAdded += fresh.length
  }
  return { added, kept: list.length - missing.length, programsAdded }
}
