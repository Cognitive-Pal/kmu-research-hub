import { requireRole } from "@/domain/authz"
import { editInstituteInput } from "@/domain/institutes"
import { AppError, isAppError } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import { writeAudit } from "../repos/audit.server"
import {
  instituteAdmins,
  profileIdByEmail,
  setProfileNameEmail,
} from "../repos/people.server"
import { updateInstituteProfile } from "./institutes-setup.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { EditInstituteInput } from "@/domain/institutes"

const EMAIL_TAKEN = "Another Research Hub account already uses this email."

/**
 * KMU corrects an institute and its focal person. A new password replaces the old one at once
 * and signs the focal person out everywhere; no email is sent.
 */
export async function editInstitute(
  deps: Deps,
  viewer: Viewer,
  raw: EditInstituteInput
): Promise<void> {
  requireRole(viewer, "kmu_admin")
  const input = parseInput(editInstituteInput, raw)
  const focal = input.focal
  const admin = focal
    ? (await instituteAdmins(deps.db, input.instituteId)).find(
        (a) => a.userId === focal.userId
      )
    : undefined
  if (focal && !admin)
    throw new AppError("NOT_FOUND", "This person is not the institute's admin.")

  await updateInstituteProfile(deps, viewer, input)
  if (!focal) return

  const email = focal.email.trim().toLowerCase()
  const holder = await profileIdByEmail(deps.db, email)
  if (holder && holder !== focal.userId)
    throw new AppError("CONFLICT", EMAIL_TAKEN, { "focal.email": EMAIL_TAKEN })
  try {
    await deps.ports.auth.admin.updateUser(focal.userId, {
      name: focal.name,
      email,
    })
  } catch (error) {
    if (isAppError(error) && error.code === "CONFLICT")
      throw new AppError("CONFLICT", EMAIL_TAKEN, {
        "focal.email": EMAIL_TAKEN,
      })
    throw error
  }
  if (focal.password) {
    await deps.ports.auth.admin.setUserPassword(focal.userId, focal.password)
    await deps.ports.auth.admin.revokeSessions(focal.userId)
  }
  await deps.db.transaction(async (tx) => {
    await setProfileNameEmail(tx, focal.userId, {
      fullName: focal.name,
      email,
    })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "institute_admin.updated",
      subjectType: "profile",
      subjectId: focal.userId,
      instituteId: input.instituteId,
      data: { passwordChanged: Boolean(focal.password) },
    })
  })
}
