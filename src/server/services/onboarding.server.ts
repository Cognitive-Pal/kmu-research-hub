import { hasRole, requireRole } from "@/domain/authz"
import { homePathFor } from "@/domain/home"
import { newPasswordIssue } from "@/domain/passwords"
import { supervisorProfileInput } from "@/domain/staff"
import { AppError, isAppError, toAppError } from "@/lib/app-error"
import { hashToken } from "../crypto/tokens.server"
import { appEnv } from "../env.server"
import { writeAudit } from "../repos/audit.server"
import { getInstitute } from "../repos/institutes.server"
import {
  claimInvitation,
  openInvitationByHash,
} from "../repos/invitations.server"
import { markPasswordChosen } from "../repos/people.server"
import { getSupervisor, updateSupervisor } from "../repos/staff.server"
import { viewerFor } from "../viewer.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { SupervisorProfileInput } from "@/domain/staff"

const WRONG_ONE_TIME =
  "The one-time password is not right. Check it against your slip."
const LINK_GONE =
  "This link has expired or was already used. Ask your institute admin for a new one."

function checkPassword(
  password: string,
  person: { email: string; name: string; oneTimePassword?: string }
) {
  const issue = newPasswordIssue(password, person)
  if (issue) throw new AppError("VALIDATION", issue, { newPassword: issue })
}

/** A supervisor who has not filled in their profile goes there next; everyone else goes home. */
async function nextPath(deps: Deps, viewer: Viewer): Promise<string> {
  if (hasRole(viewer, "supervisor")) {
    const s = await getSupervisor(deps.db, viewer.userId)
    if (s && !s.profileCompletedAt) return "/onboarding/profile"
  }
  return homePathFor(viewer)
}

/** Swaps the slip's one-time password for the person's own. Allowed while the slip is in use. */
export async function completeFirstSignIn(
  deps: Deps,
  viewer: Viewer,
  input: { currentPassword: string; newPassword: string }
): Promise<{ to: string }> {
  if (!viewer.mustChangePassword) return { to: await nextPath(deps, viewer) }
  if (viewer.slipExpired)
    throw new AppError(
      "VALIDATION",
      "This sign-in slip has expired. Ask your institute admin for a new one."
    )
  checkPassword(input.newPassword, {
    email: viewer.email,
    name: viewer.name,
    oneTimePassword: input.currentPassword,
  })
  try {
    await deps.ports.auth.changeOwnPassword(
      input.currentPassword,
      input.newPassword
    )
  } catch (error) {
    if (isAppError(error) && error.code === "VALIDATION")
      throw new AppError("VALIDATION", WRONG_ONE_TIME, {
        currentPassword: WRONG_ONE_TIME,
      })
    throw error
  }
  await deps.db.transaction(async (tx) => {
    await markPasswordChosen(tx, viewer.userId)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "account.first_sign_in",
      subjectType: "profile",
      subjectId: viewer.userId,
    })
  })
  return { to: await nextPath(deps, { ...viewer, mustChangePassword: false }) }
}

async function openInvitation(deps: Deps, token: string) {
  const hash = await hashToken(token, appEnv().TOKEN_PEPPER)
  return openInvitationByHash(deps.db, hash, new Date())
}

/** Who an invitation link is for, or null when it is unknown, used, revoked or expired. Public. */
export async function invitationInfo(deps: Deps, token: string) {
  const i = await openInvitation(deps, token)
  return i
    ? {
        name: i.name,
        email: i.email,
        purpose: i.purpose,
        instituteCode: i.instituteCode,
      }
    : null
}

/** Sets the invited person's password, uses up the link and signs them in. Public. */
export async function acceptInvitation(
  deps: Deps,
  input: { token: string; newPassword: string }
): Promise<{ to: string }> {
  const i = await openInvitation(deps, input.token)
  if (!i) throw new AppError("NOT_FOUND", LINK_GONE)
  checkPassword(input.newPassword, { email: i.email, name: i.name })
  // The password is set inside the transaction, so a failed call leaves the link usable.
  await deps.db.transaction(async (tx) => {
    if (!(await claimInvitation(tx, i.id, new Date())))
      throw new AppError("NOT_FOUND", LINK_GONE)
    await markPasswordChosen(tx, i.userId)
    await writeAudit(tx, {
      actorId: i.userId,
      action: "invitation.accepted",
      subjectType: "profile",
      subjectId: i.userId,
      instituteId: i.instituteId,
      data: { purpose: i.purpose },
    })
    await deps.ports.auth.admin.setUserPassword(i.userId, input.newPassword)
  })
  const user = await deps.ports.auth.signIn(i.email, input.newPassword)
  return { to: await nextPath(deps, await viewerFor(deps.db, user)) }
}

export async function supervisorProfile(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "supervisor")
  const s = await getSupervisor(deps.db, viewer.userId)
  if (!s) throw new AppError("NOT_FOUND", "Supervisor profile not found.")
  const inst = await getInstitute(deps.db, s.instituteId)
  return {
    name: viewer.name,
    instituteCode: inst?.code ?? "",
    designation: s.designation,
    expertise: s.expertise,
    placesPerSession: s.placesPerSession,
    bio: s.bio ?? "",
    completed: Boolean(s.profileCompletedAt),
  }
}

export async function saveSupervisorProfile(
  deps: Deps,
  viewer: Viewer,
  input: SupervisorProfileInput
): Promise<void> {
  requireRole(viewer, "supervisor")
  const r = supervisorProfileInput.safeParse(input)
  if (!r.success) throw toAppError(r.error)
  const s = await getSupervisor(deps.db, viewer.userId)
  if (!s) throw new AppError("NOT_FOUND", "Supervisor profile not found.")
  await updateSupervisor(deps.db, viewer.userId, {
    designation: r.data.designation,
    expertise: r.data.expertise,
    placesPerSession: r.data.placesPerSession,
    bio: r.data.bio ?? null,
    profileCompletedAt: s.profileCompletedAt ?? new Date(),
  })
}
