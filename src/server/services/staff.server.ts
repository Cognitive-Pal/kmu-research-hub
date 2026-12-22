import { requireRole } from "@/domain/authz"
import { daysBetween, formatListDate } from "@/domain/dates"
import { accountState, facultyRow } from "@/domain/staff"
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
  supervisorInvitation,
} from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import { getInstitute } from "../repos/institutes.server"
import {
  insertInvitation,
  revokeOpenInvitations,
} from "../repos/invitations.server"
import {
  addMembership,
  clearOneTimePassword,
  getProfile,
  hasActiveRole,
  hasOtherActiveMembership,
  insertProfile,
  profileIdByEmail,
  setMembershipStatus,
  setOneTimePassword,
} from "../repos/people.server"
import { getRules } from "../repos/rules.server"
import {
  getSupervisor,
  insertSupervisor,
  listSupervisors,
  updateSupervisor,
} from "../repos/staff.server"
import type { Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { InvitationPurpose } from "../repos/invitations.server"
import type { Mail } from "../mail/templates.server"
import type { Viewer } from "@/domain/authz"
import type { Access, ImportInput, SupervisorInput } from "@/domain/staff"

export type Slip = {
  name: string
  designation: string
  instituteCode: string
  signInAt: string
  email: string
  password: string
  expiresOn: string
}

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

const slipFor = (
  p: { name: string; designation: string; email: string },
  instituteCode: string,
  password: string,
  expires: Date
): Slip => ({
  ...p,
  instituteCode,
  signInAt: new URL(appEnv().APP_ORIGIN).host,
  password,
  expiresOn: formatListDate(expires),
})

async function instituteOf(deps: Deps, instituteId: string) {
  const inst = await getInstitute(deps.db, instituteId)
  if (!inst) throw new AppError("NOT_FOUND", "Institute not found.")
  return inst
}

type Person = {
  fullName: string
  email: string
  designation: string
  mobile?: string
}

async function createSupervisor(
  deps: Deps,
  viewer: Viewer,
  inst: { id: string; code: string },
  p: Person,
  access: Access
): Promise<{ userId: string; slip?: Slip }> {
  const rules = await getRules(deps.db)
  const email = p.email.trim().toLowerCase()
  const password = access === "slip" ? oneTimePassword() : unusablePassword()
  const expires = new Date(Date.now() + rules.slipDays * DAY)
  const userId = await createAccount(
    deps,
    {
      fullName: p.fullName,
      email,
      password,
      mobile: p.mobile,
      addedVia: access,
      oneTimeExpiresAt: access === "slip" ? expires : undefined,
    },
    async (tx, id) => {
      await addMembership(tx, {
        userId: id,
        role: "supervisor",
        instituteId: inst.id,
      })
      await insertSupervisor(tx, {
        userId: id,
        instituteId: inst.id,
        designation: p.designation,
      })
      if (access === "invitation")
        await sendInvitation(
          tx,
          {
            userId: id,
            email,
            purpose: "supervisor",
            instituteId: inst.id,
            createdBy: viewer.userId,
            days: rules.supervisorInviteDays,
          },
          (link) =>
            supervisorInvitation({
              name: p.fullName,
              adminName: viewer.name,
              instituteCode: inst.code,
              link,
              days: rules.supervisorInviteDays,
            })
        )
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: `supervisor.added_${access}`,
        subjectType: "profile",
        subjectId: id,
        instituteId: inst.id,
      })
    }
  )
  if (access === "invitation") return { userId }
  const who = { name: p.fullName, designation: p.designation, email }
  return { userId, slip: slipFor(who, inst.code, password, expires) }
}

export async function addSupervisor(
  deps: Deps,
  viewer: Viewer,
  input: SupervisorInput
): Promise<{ userId: string; slip?: Slip }> {
  requireRole(viewer, "institute_admin", input.instituteId)
  const inst = await instituteOf(deps, input.instituteId)
  return createSupervisor(deps, viewer, inst, input, input.access)
}

/** Adds each valid row on its own, so one bad row never stops the rest. */
export async function importFaculty(
  deps: Deps,
  viewer: Viewer,
  input: ImportInput
): Promise<{
  added: number
  skipped: Array<{ email: string; reason: string }>
  slips: Array<Slip>
}> {
  requireRole(viewer, "institute_admin", input.instituteId)
  const inst = await instituteOf(deps, input.instituteId)
  const seen = new Set<string>()
  const skipped: Array<{ email: string; reason: string }> = []
  const slips: Array<Slip> = []
  let added = 0
  for (const raw of input.rows) {
    const skip = (reason: string) => skipped.push({ email: raw.email, reason })
    const row = facultyRow.safeParse(raw)
    if (!row.success) {
      skip(row.error.issues[0]?.message ?? "Row is not valid")
      continue
    }
    if (seen.has(row.data.email)) {
      skip("Listed twice in the file")
      continue
    }
    seen.add(row.data.email)
    try {
      const r = await createSupervisor(
        deps,
        viewer,
        inst,
        row.data,
        input.access
      )
      added++
      if (r.slip) slips.push(r.slip)
    } catch (error) {
      if (isAppError(error) && error.code === "CONFLICT")
        skip(
          error.message === EMAIL_TAKEN
            ? "Already on Research Hub"
            : error.message
        )
      else {
        console.error("[staff] import row failed:", error)
        skip("Could not be added. Try again.")
      }
    }
  }
  return { added, skipped, slips }
}

/** The supervisor, after checking the viewer administers their institute. */
async function supervisorFor(deps: Deps, viewer: Viewer, userId: string) {
  const s = await getSupervisor(deps.db, userId)
  if (!s) throw new AppError("NOT_FOUND", "Supervisor not found.")
  requireRole(viewer, "institute_admin", s.instituteId)
  const p = await getProfile(deps.db, userId)
  if (!p) throw new AppError("NOT_FOUND", "Supervisor not found.")
  return { s, p }
}

const REACTIVATE_FIRST = "Reactivate this supervisor first."

/** A new one-time password. The old one, and any waiting invitation, stop working at once. */
export async function newSlip(
  deps: Deps,
  viewer: Viewer,
  userId: string
): Promise<Slip> {
  const { s, p } = await supervisorFor(deps, viewer, userId)
  if (s.deactivatedAt) throw new AppError("CONFLICT", REACTIVATE_FIRST)
  const [inst, rules] = await Promise.all([
    instituteOf(deps, s.instituteId),
    getRules(deps.db),
  ])
  const password = oneTimePassword()
  const expires = new Date(Date.now() + rules.slipDays * DAY)
  await deps.ports.auth.admin.setUserPassword(userId, password)
  await deps.ports.auth.admin.revokeSessions(userId)
  await deps.db.transaction(async (tx) => {
    await setOneTimePassword(tx, userId, expires)
    await revokeOpenInvitations(tx, userId)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "supervisor.slip_renewed",
      subjectType: "profile",
      subjectId: userId,
      instituteId: s.instituteId,
    })
  })
  const who = { name: p.fullName, designation: s.designation, email: p.email }
  return slipFor(who, inst.code, password, expires)
}

/** A fresh invitation link. Cancels the old link and any slip password. */
export async function resendInvitation(
  deps: Deps,
  viewer: Viewer,
  userId: string
): Promise<void> {
  const { s, p } = await supervisorFor(deps, viewer, userId)
  if (s.deactivatedAt) throw new AppError("CONFLICT", REACTIVATE_FIRST)
  if (p.firstSignInAt && !p.mustChangePassword)
    throw new AppError(
      "CONFLICT",
      "This supervisor has already chosen a password. They can use “Forgot password” on the sign-in page."
    )
  const [inst, rules] = await Promise.all([
    instituteOf(deps, s.instituteId),
    getRules(deps.db),
  ])
  await deps.ports.auth.admin.setUserPassword(userId, unusablePassword())
  await deps.db.transaction(async (tx) => {
    await clearOneTimePassword(tx, userId)
    await revokeOpenInvitations(tx, userId)
    await sendInvitation(
      tx,
      {
        userId,
        email: p.email,
        purpose: "supervisor",
        instituteId: s.instituteId,
        createdBy: viewer.userId,
        days: rules.supervisorInviteDays,
      },
      (link) =>
        supervisorInvitation({
          name: p.fullName,
          adminName: viewer.name,
          instituteCode: inst.code,
          link,
          days: rules.supervisorInviteDays,
        })
    )
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "supervisor.invitation_sent",
      subjectType: "profile",
      subjectId: userId,
      instituteId: s.instituteId,
    })
  })
}

/** Students can no longer choose them; they cannot sign in unless they hold another role. */
export async function deactivateStaff(
  deps: Deps,
  viewer: Viewer,
  userId: string,
  reason: string
): Promise<void> {
  const { s } = await supervisorFor(deps, viewer, userId)
  const m = { userId, role: "supervisor", instituteId: s.instituteId } as const
  const otherRole = await deps.db.transaction(async (tx) => {
    await setMembershipStatus(tx, m, "deactivated")
    await updateSupervisor(tx, userId, { deactivatedAt: new Date() })
    await revokeOpenInvitations(tx, userId)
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
  const { s } = await supervisorFor(deps, viewer, userId)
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

export async function supervisorsList(
  deps: Deps,
  viewer: Viewer,
  input: { instituteId: string; search?: string }
) {
  requireRole(viewer, "institute_admin", input.instituteId)
  const rows = await listSupervisors(deps.db, input.instituteId, input.search)
  const now = new Date()
  return rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    email: r.email,
    designation: r.designation,
    addedVia: r.addedVia,
    account: accountState(
      {
        deactivated: Boolean(r.deactivatedAt),
        mustChangePassword: r.mustChangePassword,
        firstSignInAt: r.firstSignInAt,
        invitationExpiresAt: r.invitationExpiresAt,
      },
      now
    ),
    lastSignInAt: r.lastSignInAt,
    slipMadeAt: r.slipMadeAt,
    invitationExpiresAt: r.invitationExpiresAt,
    waitingRequests: r.waitingRequests,
    oldestWaitingDays: r.oldestWaitingAt
      ? daysBetween(r.oldestWaitingAt, now)
      : null,
  }))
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
 * An institute admin whose password KMU chose and hands over in person, like a slip: no email.
 * It works once; the person sets their own at first sign-in, before it expires.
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
): Promise<{ userId: string; slip: Slip }> {
  requireRole(actor, "kmu_admin")
  const [inst, rules] = await Promise.all([
    instituteOf(deps, input.instituteId),
    getRules(deps.db),
  ])
  const expires = new Date(Date.now() + rules.slipDays * DAY)
  const email = input.email.trim().toLowerCase()
  const userId = await createAccount(
    deps,
    {
      fullName: input.fullName,
      email,
      password: input.password,
      addedVia: "slip",
      oneTimeExpiresAt: expires,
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
  const who = { name: input.fullName, designation: "Institute admin", email }
  return { userId, slip: slipFor(who, inst.code, input.password, expires) }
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
