import { requireRole } from "@/domain/authz"
import { formatListDate } from "@/domain/dates"
import { normaliseMobile } from "@/domain/students"
import { AppError, isAppError } from "@/lib/app-error"
import {
  hashToken,
  oneTimePassword,
  randomToken,
} from "../crypto/tokens.server"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import {
  adminInvitation,
  outsideCoSupervisorInvitation,
} from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import { getInstitute } from "../repos/institutes.server"
import { insertInvitation } from "../repos/invitations.server"
import {
  addMembership,
  hasActiveRole,
  hasOtherActiveMembership,
  insertProfile,
  profileIdByEmail,
  setMembershipStatus,
} from "../repos/people.server"
import { getRules } from "../repos/rules.server"
import {
  getSupervisor,
  listSupervisors,
  markSeenByAdmin,
  updateSupervisor,
} from "../repos/staff.server"
import type { Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { InvitationPurpose } from "../repos/invitations.server"
import type { Mail } from "../mail/templates.server"
import type { Viewer } from "@/domain/authz"

const DAY = 86_400_000
const EMAIL_TAKEN =
  "This email already has a Research Hub account. Use another email or contact KMU."
const ORPHANED =
  "This email was used in a failed attempt. Contact KMU to clear it."

/** A password nobody sees: the person sets their own from the invitation link. */
const unusablePassword = () => randomToken() + randomToken()

/**
 * Creates the auth user, then our rows in one transaction. If the transaction fails the
 * auth user is banned, so it can never sign in without a profile.
 */
async function createAccount(
  deps: Deps,
  a: {
    fullName: string
    email: string
    password: string
    mobile?: string
    addedVia: "slip" | "invitation" | "bootstrap"
    oneTimeExpiresAt?: Date
  },
  rows: (tx: Tx, userId: string) => Promise<void>
): Promise<string> {
  if (await profileIdByEmail(deps.db, a.email))
    throw new AppError("CONFLICT", EMAIL_TAKEN, {
      email: "Already has an account.",
    })
  let userId: string
  try {
    ;({ userId } = await deps.ports.auth.admin.createUser({
      name: a.fullName,
      email: a.email,
      password: a.password,
    }))
  } catch (error) {
    if (isAppError(error) && error.code === "CONFLICT") {
      console.error("[staff] auth user without a profile:", a.email)
      throw new AppError("CONFLICT", ORPHANED, { email: ORPHANED })
    }
    throw error
  }
  try {
    await deps.db.transaction(async (tx) => {
      await insertProfile(tx, {
        id: userId,
        fullName: a.fullName,
        email: a.email,
        mobile: a.mobile ? normaliseMobile(a.mobile) : null,
        addedVia: a.addedVia,
        mustChangePassword: Boolean(a.oneTimeExpiresAt),
        oneTimeExpiresAt: a.oneTimeExpiresAt ?? null,
      })
      await rows(tx, userId)
    })
  } catch (error) {
    await deps.ports.auth.admin
      .banUser(userId, "orphaned during creation")
      .catch((e: unknown) => console.error("[staff] ban failed:", e))
    throw error
  }
  return userId
}

/** Stores the hashed token and queues the email with the link. */
async function sendInvitation(
  tx: Tx,
  i: {
    userId: string
    email: string
    purpose: InvitationPurpose
    instituteId: string | null
    createdBy: string
    days: number
  },
  compose: (link: string) => Mail
) {
  const env = appEnv()
  const token = randomToken()
  await insertInvitation(tx, {
    tokenHash: await hashToken(token, env.TOKEN_PEPPER),
    userId: i.userId,
    purpose: i.purpose,
    instituteId: i.instituteId,
    expiresAt: new Date(Date.now() + i.days * DAY),
    createdBy: i.createdBy,
  })
  await enqueueJob(tx, "email", {
    to: i.email,
    ...compose(`${env.APP_ORIGIN}/invite/${token}`),
  })
}

async function instituteOf(deps: Deps, instituteId: string) {
  const inst = await getInstitute(deps.db, instituteId)
  if (!inst) throw new AppError("NOT_FOUND", "Institute not found.")
  return inst
}

/** The supervisor, after checking the viewer administers their institute. */
async function supervisorFor(deps: Deps, viewer: Viewer, userId: string) {
  const s = await getSupervisor(deps.db, userId)
  if (!s) throw new AppError("NOT_FOUND", "Supervisor not found.")
  requireRole(viewer, "institute_admin", s.instituteId)
  return s
}

/** Students can no longer choose them; they cannot sign in unless they hold another role. */
export async function deactivateStaff(
  deps: Deps,
  viewer: Viewer,
  userId: string,
  reason: string
): Promise<void> {
  const s = await supervisorFor(deps, viewer, userId)
  const m = { userId, role: "supervisor", instituteId: s.instituteId } as const
  const otherRole = await deps.db.transaction(async (tx) => {
    await setMembershipStatus(tx, m, "deactivated")
    await updateSupervisor(tx, userId, { deactivatedAt: new Date() })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "supervisor.deactivated",
      subjectType: "profile",
      subjectId: userId,
      instituteId: s.instituteId,
      data: { reason },
    })
    return hasOtherActiveMembership(tx, userId, "supervisor")
  })
  if (otherRole) return
  await deps.ports.auth.admin.banUser(userId, reason)
  await deps.ports.auth.admin.revokeSessions(userId)
}

export async function reactivateStaff(
  deps: Deps,
  viewer: Viewer,
  userId: string
): Promise<void> {
  const s = await supervisorFor(deps, viewer, userId)
  const m = { userId, role: "supervisor", instituteId: s.instituteId } as const
  await deps.db.transaction(async (tx) => {
    await setMembershipStatus(tx, m, "active")
    await updateSupervisor(tx, userId, { deactivatedAt: null })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "supervisor.reactivated",
      subjectType: "profile",
      subjectId: userId,
      instituteId: s.instituteId,
    })
  })
  await deps.ports.auth.admin.unbanUser(userId)
}

/** Faculty of one institute, newest registrations first among those the admin has not checked. */
export async function supervisorsList(
  deps: Deps,
  viewer: Viewer,
  input: { instituteId: string; search?: string }
) {
  requireRole(viewer, "institute_admin", input.instituteId)
  const rows = await listSupervisors(deps.db, input.instituteId, input.search)
  return rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    designation: r.designation,
    cnic: r.cnic,
    mobile: r.mobile,
    registeredAt: r.createdAt,
    isNew: !r.adminSeenAt,
    active: !r.deactivatedAt,
    lastSignInAt: r.lastSignInAt,
    waitingRequests: r.waitingRequests,
  }))
}

/** The admin has checked this self-registered account; it stops showing as new. */
export async function markFacultySeen(
  deps: Deps,
  viewer: Viewer,
  userId: string
): Promise<void> {
  const s = await supervisorFor(deps, viewer, userId)
  if (!s.adminSeenAt) await markSeenByAdmin(deps.db, userId)
}

/** Invites an institute admin (a focal person) or another KMU admin by email. KMU admins only. */
export async function inviteAccount(
  deps: Deps,
  actor: Viewer,
  input: {
    purpose: "institute_admin" | "kmu_admin"
    instituteId: string | null
    fullName: string
    email: string
  }
): Promise<{ userId: string }> {
  requireRole(actor, "kmu_admin")
  const instituteId = input.purpose === "kmu_admin" ? null : input.instituteId
  if (input.purpose === "institute_admin" && !instituteId)
    throw new AppError("VALIDATION", "Choose the institute.")
  const inst = instituteId ? await instituteOf(deps, instituteId) : null
  const rules = await getRules(deps.db)
  const email = input.email.trim().toLowerCase()
  const userId = await createAccount(
    deps,
    {
      fullName: input.fullName,
      email,
      password: unusablePassword(),
      addedVia: "invitation",
    },
    async (tx, id) => {
      await addMembership(tx, { userId: id, role: input.purpose, instituteId })
      await sendInvitation(
        tx,
        {
          userId: id,
          email,
          purpose: input.purpose,
          instituteId,
          createdBy: actor.userId,
          days: rules.supervisorInviteDays,
        },
        (link) =>
          adminInvitation({
            name: input.fullName,
            inviterName: actor.name,
            instituteCode: inst?.code ?? null,
            link,
            days: rules.supervisorInviteDays,
          })
      )
      await writeAudit(tx, {
        actorId: actor.userId,
        action: `${input.purpose}.invited`,
        subjectType: "profile",
        subjectId: id,
        instituteId,
      })
    }
  )
  return { userId }
}

/**
 * An institute admin (the focal person) whose password KMU chooses and hands over in person.
 * The password is theirs to keep: no email, no forced change.
 */
export async function addInstituteAdmin(
  deps: Deps,
  actor: Viewer,
  input: {
    instituteId: string
    fullName: string
    email: string
    password: string
  }
): Promise<{ userId: string }> {
  requireRole(actor, "kmu_admin")
  await instituteOf(deps, input.instituteId)
  const userId = await createAccount(
    deps,
    {
      fullName: input.fullName,
      email: input.email.trim().toLowerCase(),
      password: input.password,
      addedVia: "slip",
    },
    async (tx, id) => {
      await addMembership(tx, {
        userId: id,
        role: "institute_admin",
        instituteId: input.instituteId,
      })
      await writeAudit(tx, {
        actorId: actor.userId,
        action: "institute_admin.added",
        subjectType: "profile",
        subjectId: id,
        instituteId: input.instituteId,
      })
    }
  )
  return { userId }
}

/**
 * Creates the limited account of a co-supervisor from outside KMU and emails the invitation.
 * `rows` links the account to the research in the same transaction. The caller checks who may do this.
 */
export async function inviteOutsideCoSupervisor(
  deps: Deps,
  actor: Viewer,
  input: {
    fullName: string
    email: string
    supervisorName: string
    title: string
  },
  rows: (tx: Tx, userId: string) => Promise<void>
): Promise<{ userId: string }> {
  const rules = await getRules(deps.db)
  const userId = await createAccount(
    deps,
    {
      fullName: input.fullName,
      email: input.email,
      password: unusablePassword(),
      addedVia: "invitation",
    },
    async (tx, id) => {
      await addMembership(tx, {
        userId: id,
        role: "external_cosupervisor",
        instituteId: null,
      })
      await sendInvitation(
        tx,
        {
          userId: id,
          email: input.email,
          purpose: "external_cosupervisor",
          instituteId: null,
          createdBy: actor.userId,
          days: rules.supervisorInviteDays,
        },
        (link) =>
          outsideCoSupervisorInvitation({
            name: input.fullName,
            supervisorName: input.supervisorName,
            title: input.title,
            link,
            days: rules.supervisorInviteDays,
          })
      )
      await writeAudit(tx, {
        actorId: actor.userId,
        action: "external_cosupervisor.invited",
        subjectType: "profile",
        subjectId: id,
      })
      await rows(tx, id)
    }
  )
  return { userId }
}

/** The institute an admin is working on, for page headings. */
export async function adminInstitute(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, "institute_admin", instituteId)
  const inst = await instituteOf(deps, instituteId)
  return { id: inst.id, code: inst.code, name: inst.name }
}

/**
 * The first KMU admin, made from the command line (scripts/bootstrap-kmu-admin.ts).
 * Refuses when one exists, unless `another` is set. The password is returned once, to print.
 */
export async function bootstrapKmuAdmin(
  deps: Deps,
  input: { fullName: string; email: string; another?: boolean }
): Promise<{ userId: string; password: string; expiresOn: string }> {
  if (!input.another && (await hasActiveRole(deps.db, "kmu_admin")))
    throw new AppError(
      "CONFLICT",
      "A KMU admin already exists. Pass --another to add a second one."
    )
  const rules = await getRules(deps.db)
  const password = oneTimePassword()
  const expires = new Date(Date.now() + rules.slipDays * DAY)
  const userId = await createAccount(
    deps,
    {
      fullName: input.fullName,
      email: input.email.trim().toLowerCase(),
      password,
      addedVia: "bootstrap",
      oneTimeExpiresAt: expires,
    },
    async (tx, id) => {
      await addMembership(tx, {
        userId: id,
        role: "kmu_admin",
        instituteId: null,
      })
      await writeAudit(tx, {
        actorId: null,
        action: "kmu_admin.bootstrapped",
        subjectType: "profile",
        subjectId: id,
      })
    }
  )
  return { userId, password, expiresOn: formatListDate(expires) }
}
