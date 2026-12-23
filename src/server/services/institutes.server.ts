import { requireRole } from "@/domain/authz"
import { newId } from "@/domain/ids"
import { isValidCode } from "@/domain/text"
import { AppError, pgCode } from "@/lib/app-error"
import { writeAudit } from "../repos/audit.server"
import {
  codeTaken,
  getInstitute,
  insertInstitute,
  instituteListTotals,
  institutesWithCounts,
  registeredStudents,
  stageCounts,
  unlistedInstitutes,
  updateInstitute,
} from "../repos/institutes.server"
import { profileIdByEmail } from "../repos/people.server"
import { addInstituteAdmin } from "./staff.server"
import type { Deps } from "../deps.server"
import type { Stage } from "../repos/institutes.server"
import type { Viewer } from "@/domain/authz"
import type { InstituteListInput } from "@/domain/institutes"

export const codeUsed = (code: string) =>
  `The code ${code} is already used by another institute.`
export const FOCAL_HAS_ACCOUNT =
  "This email already has a Research Hub account. Use the focal person's personal email."

export async function instituteOrThrow(deps: Deps, id: string) {
  const inst = await getInstitute(deps.db, id)
  if (!inst) throw new AppError("NOT_FOUND", "Institute not found.")
  return inst
}

/** Refuses a malformed or taken code, or a focal email that already has an account. */
export async function checkCodeAndFocal(
  deps: Deps,
  code: string,
  focalEmail: string | undefined,
  exceptId?: string
) {
  if (!isValidCode(code))
    throw new AppError("VALIDATION", "Check the code.", {
      code: "Use 2 to 8 capital letters or digits, such as IPMR.",
    })
  if (await codeTaken(deps.db, code, exceptId))
    throw new AppError("CONFLICT", codeUsed(code), { code: codeUsed(code) })
  if (focalEmail && (await profileIdByEmail(deps.db, focalEmail)))
    throw new AppError("CONFLICT", FOCAL_HAS_ACCOUNT, {
      "focal.email": FOCAL_HAS_ACCOUNT,
    })
}

/**
 * KMU adds an institute: it starts in setup. A focal person, when given, becomes its admin with
 * the password KMU chose; without one the institute waits for an admin.
 */
export async function addInstitute(
  deps: Deps,
  viewer: Viewer,
  input: {
    name: string
    code: string
    status: "constituent" | "affiliated"
    city: string
    focal?: { name: string; email: string; password: string }
  }
): Promise<{ instituteId: string }> {
  requireRole(viewer, "kmu_admin")
  await checkCodeAndFocal(deps, input.code, input.focal?.email)
  const instituteId = newId("ins")
  try {
    await deps.db.transaction(async (tx) => {
      await insertInstitute(tx, {
        id: instituteId,
        name: input.name,
        code: input.code,
        status: input.status,
        city: input.city,
        stage: "setting_up",
        request: null,
        requestRef: null,
      })
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "institute.added",
        subjectType: "institute",
        subjectId: instituteId,
        instituteId,
      })
    })
  } catch (error) {
    if (pgCode(error) === "23505")
      throw new AppError("CONFLICT", codeUsed(input.code))
    throw error
  }
  if (input.focal)
    await addInstituteAdmin(deps, viewer, {
      instituteId,
      fullName: input.focal.name,
      email: input.focal.email,
      password: input.focal.password,
    })
  return { instituteId }
}

export async function listInstitutes(
  deps: Deps,
  viewer: Viewer,
  f: InstituteListInput
) {
  requireRole(viewer, "kmu_admin")
  const filter = { stage: f.stage === "all" ? undefined : f.stage, q: f.q }
  const [rows, totals, counts, students, unlistedRequests] = await Promise.all([
    institutesWithCounts(deps.db, { ...filter, page: f.page }),
    instituteListTotals(deps.db, filter),
    stageCounts(deps.db),
    registeredStudents(deps.db),
    unlistedInstitutes(deps.db),
  ])
  return { institutes: rows, ...totals, counts, students, unlistedRequests }
}

/** Suspended institutes leave registration and cannot submit; their records stay in the library. */
export async function suspendInstitute(
  deps: Deps,
  viewer: Viewer,
  id: string,
  reason: string
): Promise<void> {
  requireRole(viewer, "kmu_admin")
  const inst = await instituteOrThrow(deps, id)
  if (inst.stage !== "live" && inst.stage !== "setting_up")
    throw new AppError(
      "CONFLICT",
      "Only institutes in setup or live can be suspended."
    )
  await deps.db.transaction(async (tx) => {
    await updateInstitute(tx, id, { stage: "suspended" })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "institute.suspended",
      subjectType: "institute",
      subjectId: id,
      instituteId: id,
      data: { reason, from: inst.stage },
    })
  })
}

/** Back to live if it had gone live before, otherwise back to setup. */
export async function reactivateInstitute(
  deps: Deps,
  viewer: Viewer,
  id: string
): Promise<void> {
  requireRole(viewer, "kmu_admin")
  const inst = await instituteOrThrow(deps, id)
  if (inst.stage !== "suspended")
    throw new AppError("CONFLICT", "This institute is not suspended.")
  const stage = inst.liveAt ? "live" : "setting_up"
  await deps.db.transaction(async (tx) => {
    await updateInstitute(tx, id, { stage })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "institute.reactivated",
      subjectType: "institute",
      subjectId: id,
      instituteId: id,
      data: { to: stage },
    })
  })
}
