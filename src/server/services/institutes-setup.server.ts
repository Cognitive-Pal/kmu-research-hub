import { hasRole, requireRole } from "@/domain/authz"
import { setupChecklist } from "@/domain/institutes"
import { AppError, pgCode } from "@/lib/app-error"
import { enqueueJob } from "../jobs/jobs.server"
import { instituteLive } from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import {
  codeTaken,
  insertPrograms,
  institutePrograms,
  setupNumbers,
  updateInstitute,
  updateProgram,
} from "../repos/institutes.server"
import { activeRoleEmails } from "../repos/people.server"
import { codeUsed, instituteOrThrow } from "./institutes.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type {
  ProfileInput,
  ProgramsInput,
  SetupCounts,
} from "@/domain/institutes"

const ADMINS = ["institute_admin", "kmu_admin"] as const
const CODE_LOCKED =
  "This code is already used in Research IDs and cannot change."

/** The institute, its checklist and the counts behind it. Institute admin of that institute, or KMU. */
export async function getSetup(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, [...ADMINS], instituteId)
  const inst = await instituteOrThrow(deps, instituteId)
  const n = await setupNumbers(deps.db, instituteId)
  const counts: SetupCounts = {
    profileComplete: Boolean(
      inst.name && inst.city && inst.request?.profileConfirmedAt
    ),
    activePrograms: n.activePrograms,
    supervisors: n.supervisors,
    // The archive importer arrives in plan 06.
    archiveRecords: 0,
  }
  return {
    institute: {
      id: inst.id,
      name: inst.name,
      code: inst.code,
      status: inst.status,
      city: inst.city,
      stage: inst.stage,
      codeLocked: Boolean(inst.codeLockedAt),
      liveAt: inst.liveAt,
    },
    checklist: setupChecklist(counts),
    counts,
  }
}

export async function updateInstituteProfile(
  deps: Deps,
  viewer: Viewer,
  input: ProfileInput
): Promise<void> {
  requireRole(viewer, [...ADMINS], input.instituteId)
  const inst = await instituteOrThrow(deps, input.instituteId)
  const code = input.code ?? inst.code
  if (code !== inst.code) {
    if (inst.codeLockedAt)
      throw new AppError("VALIDATION", CODE_LOCKED, { code: CODE_LOCKED })
    if (inst.stage !== "setting_up" && !hasRole(viewer, "kmu_admin"))
      throw new AppError(
        "VALIDATION",
        "Only KMU can change the code after go-live.",
        { code: "Only KMU can change the code after go-live." }
      )
    if (await codeTaken(deps.db, code, inst.id))
      throw new AppError("CONFLICT", codeUsed(code), { code: codeUsed(code) })
  }
  try {
    await deps.db.transaction(async (tx) => {
      await updateInstitute(tx, inst.id, {
        name: input.name,
        city: input.city,
        status: input.status,
        code,
        request: {
          ...inst.request,
          profileConfirmedAt:
            inst.request?.profileConfirmedAt ?? new Date().toISOString(),
        },
      })
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "institute.profile_updated",
        subjectType: "institute",
        subjectId: inst.id,
        instituteId: inst.id,
        data: code !== inst.code ? { from: inst.code, to: code } : undefined,
      })
    })
  } catch (error) {
    if (pgCode(error) === "23505")
      throw new AppError("CONFLICT", codeUsed(code), { code: codeUsed(code) })
    throw error
  }
}

/** Every program of the institute, for the programs page. */
export async function listPrograms(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, [...ADMINS], instituteId)
  const rows = await institutePrograms(deps.db, instituteId)
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    code: p.code,
    level: p.level,
    active: p.active,
    codeLocked: Boolean(p.codeLockedAt),
  }))
}

/** Adds new programs and updates the given ones. Programs are deactivated, never deleted. */
export async function savePrograms(
  deps: Deps,
  viewer: Viewer,
  input: ProgramsInput
): Promise<void> {
  requireRole(viewer, [...ADMINS], input.instituteId)
  const existing = new Map(
    (await institutePrograms(deps.db, input.instituteId)).map((p) => [p.id, p])
  )
  for (const p of input.programs) {
    if (!p.id) continue
    const old = existing.get(p.id)
    if (!old) throw new AppError("NOT_FOUND", "Program not found.")
    if (old.codeLockedAt && old.code !== p.code)
      throw new AppError("VALIDATION", CODE_LOCKED, { code: CODE_LOCKED })
  }
  try {
    await deps.db.transaction(async (tx) => {
      for (const { id, ...p } of input.programs)
        if (id) await updateProgram(tx, id, p)
      await insertPrograms(
        tx,
        input.instituteId,
        input.programs.filter((p) => !p.id)
      )
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "institute.programs_saved",
        subjectType: "institute",
        subjectId: input.instituteId,
        instituteId: input.instituteId,
        data: { codes: input.programs.map((p) => p.code) },
      })
    })
  } catch (error) {
    if (pgCode(error) === "23505")
      throw new AppError(
        "CONFLICT",
        "Another program at this institute already uses that code.",
        { code: "Already used by another program." }
      )
    throw error
  }
}

/** Opens the institute to students. Refused until the required checklist items are done. */
export async function goLive(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
): Promise<void> {
  const setup = await getSetup(deps, viewer, instituteId)
  if (setup.institute.stage !== "setting_up")
    throw new AppError("CONFLICT", "Only an institute in setup can go live.")
  if (!setup.checklist.canGoLive)
    throw new AppError(
      "CONFLICT",
      "Finish the institute profile, programs and faculty first."
    )
  const { code, name } = setup.institute
  const kmuAdmins = await activeRoleEmails(deps.db, "kmu_admin")
  await deps.db.transaction(async (tx) => {
    await updateInstitute(tx, instituteId, {
      stage: "live",
      liveAt: new Date(),
    })
    for (const to of kmuAdmins)
      await enqueueJob(tx, "email", { to, ...instituteLive({ code, name }) })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "institute.live",
      subjectType: "institute",
      subjectId: instituteId,
      instituteId,
    })
  })
}
