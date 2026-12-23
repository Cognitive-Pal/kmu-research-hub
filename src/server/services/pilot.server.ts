import { requireRole } from "@/domain/authz"
import {
  instituteIdByCode,
  institutePrograms,
} from "../repos/institutes.server"
import { instituteAdmins } from "../repos/people.server"
import { addInstitute } from "./institutes.server"
import { savePrograms } from "./institutes-setup.server"
import { addInstituteAdmin } from "./staff.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { PilotFile } from "@/domain/pilot"

/**
 * Adds each pilot institute that is missing (in setup, focal person as its admin), the focal
 * person of one that exists without an admin, then any of its programs that are missing. Safe to
 * run again: nothing that exists is changed.
 */
export async function seedPilot(
  deps: Deps,
  actor: Viewer,
  pilot: PilotFile
): Promise<
  Array<{
    code: string
    added: boolean
    adminAdded: boolean
    newPrograms: Array<string>
  }>
> {
  requireRole(actor, "kmu_admin")
  const result = []
  for (const { programs, ...inst } of pilot.institutes) {
    const existingId = await instituteIdByCode(deps.db, inst.code)
    const instituteId =
      existingId ?? (await addInstitute(deps, actor, inst)).instituteId
    const adminAdded =
      !!existingId && !(await instituteAdmins(deps.db, existingId)).length
    if (adminAdded)
      await addInstituteAdmin(deps, actor, {
        instituteId,
        fullName: inst.focal.name,
        email: inst.focal.email,
        password: inst.focal.password,
      })
    const have = new Set(
      (await institutePrograms(deps.db, instituteId)).map((p) => p.code)
    )
    const missing = programs.filter((p) => !have.has(p.code))
    if (missing.length)
      await savePrograms(deps, actor, {
        instituteId,
        programs: missing.map((p) => ({ ...p, active: true })),
      })
    result.push({
      code: inst.code,
      added: !existingId,
      adminAdded,
      newPrograms: missing.map((p) => p.code),
    })
  }
  return result
}
