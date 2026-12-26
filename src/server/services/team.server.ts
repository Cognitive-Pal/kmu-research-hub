import { hasRole, requireRole } from "@/domain/authz"
import { maskCnic } from "@/domain/students"
import {
  MAX_FOUND,
  checkInvite,
  crossInstituteInput,
  invitable,
  inviteCoAuthorsInput,
  memberInput,
  respondInput,
  searchCoAuthorsInput,
  searchKey,
} from "@/domain/team"
import { AppError, pgCode } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import {
  coAuthorInvitation,
  crossInstituteRefused,
  crossInstituteRequest,
  invitationAnswered,
} from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import { getInstitute } from "../repos/institutes.server"
import {
  LIVE_STATUSES,
  candidatesByIds,
  countMembers,
  crossInstituteWaiting,
  insertMember,
  joinedMembers,
  lockMember,
  openInvitationsOf,
  searchCandidates,
  teamRows,
  updateMember,
} from "../repos/members.server"
import { getProfile, instituteAdminEmails } from "../repos/people.server"
import {
  activeResearchOf,
  getResearch,
  insertEvent,
  lockResearch,
} from "../repos/research.server"
import { getStudent } from "../repos/students.server"
import { researchAccess } from "./access.server"
import { MOVED_ON, lockOwnResearch } from "./research.server"
import { readRules } from "./rules.server"
import type { Executor, Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { Mail } from "../mail/templates.server"
import type { ResearchRow } from "../repos/research.server"
import type { Viewer } from "@/domain/authz"
import type { UniversityRules } from "@/domain/rules"
import type { z } from "zod"

const DAY_MS = 86_400_000
const ALREADY_IN = "You are already in another active research."
const DRAFT_ONLY = "The team can change only while the research is a draft."

export const teamLink = (researchId: string) =>
  `${appEnv().APP_ORIGIN}/my-research/${researchId}/team`
const invitationsLink = () => `${appEnv().APP_ORIGIN}/invitations`
const approvalsLink = () => `${appEnv().APP_ORIGIN}/admin/approvals`
const inviteExpiry = (at: Date, rules: UniversityRules) =>
  new Date(at.getTime() + rules.coAuthorInviteDays * DAY_MS)

/** What the team can still take. A research not saved yet (no id) has only the lead in it. */
async function teamPlaces(
  ex: Executor,
  r: { id: string | null; instituteId: string },
  viewer: Viewer,
  rules: UniversityRules
) {
  const used = r.id ? await countMembers(ex, r.id, LIVE_STATUSES) : 1
  return {
    leadUserId: viewer.userId,
    leadInstituteId: r.instituteId,
    placesLeft: Math.max(0, rules.maxStudents - used),
    maxStudents: rules.maxStudents,
  }
}

/**
 * The lead looks a classmate up by registration, CNIC or enrollment number, on a draft or a
 * research not saved yet. The closest numbers come first; a CNIC is never shown in full.
 */
export async function searchCoAuthors(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof searchCoAuthorsInput>
) {
  requireRole(viewer, "student")
  const { researchId, query } = parseInput(searchCoAuthorsInput, input)
  const r = researchId
    ? await draftToInviteTo(deps, viewer, researchId)
    : await newResearchOf(deps, viewer)
  const { rules } = await readRules(deps)
  const key = searchKey(query)
  const [team, found] = await Promise.all([
    teamPlaces(deps.db, r, viewer, rules),
    searchCandidates(deps.db, r.id, {
      key,
      not: viewer.userId,
      limit: MAX_FOUND,
    }),
  ])
  const byCnic = /^\d+$/.test(key)
  return found.map((s) => ({
    userId: s.userId,
    name: s.name,
    number: s.registrationNo ?? s.enrollmentNo,
    // Only someone already typing digits sees part of a CNIC.
    cnic: byCnic && s.cnic ? maskCnic(s.cnic) : null,
    programName: s.programName,
    instituteName: s.instituteName,
    ...checkInvite(s, team),
  }))
}

async function draftToInviteTo(deps: Deps, viewer: Viewer, researchId: string) {
  if (!(await researchAccess(deps.db, researchId, viewer)).canEdit)
    throw new AppError("FORBIDDEN", "Only the lead student invites co-authors.")
  const r = await getResearch(deps.db, researchId)
  if (r?.stage !== "draft") throw new AppError("CONFLICT", DRAFT_ONLY)
  return r
}

/** The research the student is about to create: theirs, at their institute. */
async function newResearchOf(deps: Deps, viewer: Viewer) {
  const s = await getStudent(deps.db, viewer.userId)
  if (!s?.instituteId)
    throw new AppError(
      "CONFLICT",
      "Add your academic details before inviting co-authors."
    )
  return { id: null, instituteId: s.instituteId }
}

/**
 * Invites every chosen student who can still join, inside one transaction on the locked research.
 * Same institute: invited at once. Another institute: waits for both institute admins.
 */
export async function inviteCoAuthors(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof inviteCoAuthorsInput>
) {
  requireRole(viewer, "student")
  const { researchId, userIds } = parseInput(inviteCoAuthorsInput, input)
  const { rules } = await readRules(deps)
  return deps.db.transaction(async (tx) => {
    const r = await lockOwnResearch(tx, viewer, researchId, ["draft"])
    const team = await teamPlaces(tx, r, viewer, rules)
    const found = await candidatesByIds(tx, r.id, userIds)
    const at = new Date()
    const home = await getInstitute(tx, r.instituteId)
    let invited = 0
    let awaitingAdmins = 0
    for (const userId of new Set(userIds)) {
      const s = found.find((f) => f.userId === userId)
      if (!s) continue
      const { result } = checkInvite(s, team)
      if (!invitable(result)) continue
      team.placesLeft -= 1
      const cross = result === "cross_institute"
      await insertMember(tx, {
        researchId,
        userId: s.userId,
        role: "co_author",
        status: cross ? "awaiting_admins" : "invited",
        active: true,
        crossInstitute: cross,
        invitedBy: viewer.userId,
        invitedAt: at,
        expiresAt: cross ? null : inviteExpiry(at, rules),
      })
      await insertEvent(tx, {
        researchId,
        actorId: viewer.userId,
        kind: "co_author_invited",
        data: { userId: s.userId, name: s.name, crossInstitute: cross },
      })
      if (cross) {
        awaitingAdmins += 1
        const mail = crossInstituteRequest({
          leadName: viewer.name,
          leadInstitute: home?.name ?? "",
          studentName: s.name,
          studentInstitute: s.instituteName,
          title: r.title,
          link: approvalsLink(),
        })
        const admins = [
          ...(await instituteAdminEmails(tx, r.instituteId)),
          ...(await instituteAdminEmails(tx, s.instituteId)),
        ]
        for (const to of new Set(admins))
          await enqueueJob(tx, "email", { to, ...mail })
      } else {
        invited += 1
        await enqueueJob(tx, "email", {
          to: s.email,
          ...coAuthorInvitation({
            studentName: s.name,
            leadName: viewer.name,
            title: r.title,
            days: rules.coAuthorInviteDays,
            link: invitationsLink(),
          }),
        })
      }
    }
    if (!invited && !awaitingAdmins)
      throw new AppError(
        "VALIDATION",
        "None of these students can be invited now. Search for them again to see why."
      )
    return { invited, awaitingAdmins }
  })
}

/** Locks a member row and its research; the research must still be a draft. */
async function lockMemberInDraft(tx: Tx, memberId: string) {
  const m = await lockMember(tx, memberId)
  if (!m) throw new AppError("NOT_FOUND", "Invitation not found.")
  const r = await lockResearch(tx, m.researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  if (r.stage !== "draft") throw new AppError("CONFLICT", MOVED_ON)
  return { m, r }
}

async function mailLead(
  tx: Tx,
  r: ResearchRow,
  compose: (leadName: string) => Mail
) {
  const lead = r.leadStudentId
    ? await getProfile(tx, r.leadStudentId)
    : undefined
  if (lead)
    await enqueueJob(tx, "email", { to: lead.email, ...compose(lead.fullName) })
}

export async function respondToInvitation(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof respondInput>
): Promise<void> {
  requireRole(viewer, "student")
  const { memberId, answer } = parseInput(respondInput, input)
  const joined = answer === "join"
  try {
    await deps.db.transaction(async (tx) => {
      const { m, r } = await lockMemberInDraft(tx, memberId)
      if (m.userId !== viewer.userId)
        throw new AppError("FORBIDDEN", "This invitation is not for you.")
      if (m.status !== "invited" || (m.expiresAt && m.expiresAt <= new Date()))
        throw new AppError("CONFLICT", "This invitation is no longer open.")
      // The unique index on joined, active members is the final guard against a race.
      if (joined && (await activeResearchOf(tx, viewer.userId)))
        throw new AppError("CONFLICT", ALREADY_IN)
      await updateMember(tx, m.id, {
        status: joined ? "joined" : "declined",
        respondedAt: new Date(),
      })
      await insertEvent(tx, {
        researchId: r.id,
        actorId: viewer.userId,
        kind: joined ? "co_author_joined" : "co_author_declined",
      })
      await mailLead(tx, r, (leadName) =>
        invitationAnswered({
          leadName,
          studentName: viewer.name,
          joined,
          title: r.title,
          link: teamLink(r.id),
        })
      )
    })
  } catch (error) {
    if (pgCode(error) === "23505") throw new AppError("CONFLICT", ALREADY_IN)
    throw error
  }
}

/** The lead removes a co-author or withdraws an invitation, or a co-author leaves. Drafts only. */
export async function removeMember(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof memberInput>
): Promise<void> {
  requireRole(viewer, "student")
  const { memberId } = parseInput(memberInput, input)
  await deps.db.transaction(async (tx) => {
    const { m, r } = await lockMemberInDraft(tx, memberId)
    const self = m.userId === viewer.userId
    if (m.role === "lead")
      throw new AppError("FORBIDDEN", "The lead stays with the research.")
    if (!self && !(await researchAccess(tx, r.id, viewer)).canEdit)
      throw new AppError("FORBIDDEN", "Only the lead student changes the team.")
    if (!LIVE_STATUSES.includes(m.status))
      throw new AppError("CONFLICT", "This student is no longer in the team.")
    await updateMember(tx, m.id, { status: "removed" })
    const p = await getProfile(tx, m.userId)
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: self ? "member_left" : "member_removed",
      data: { userId: m.userId, name: p?.fullName ?? null },
    })
  })
}

/**
 * Both institute admins agree before a student from another institute is invited.
 * The admin of the research's institute and the admin of the student's institute each decide once.
 */
export async function approveCrossInstitute(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof crossInstituteInput>
): Promise<void> {
  requireRole(viewer, "institute_admin")
  const { memberId, decision, note } = parseInput(crossInstituteInput, input)
  const { rules } = await readRules(deps)
  await deps.db.transaction(async (tx) => {
    const { m, r } = await lockMemberInDraft(tx, memberId)
    const s = await getStudent(tx, m.userId)
    const home = hasRole(viewer, "institute_admin", r.instituteId)
    const other =
      Boolean(s?.instituteId) &&
      hasRole(viewer, "institute_admin", s!.instituteId!)
    if (!home && !other)
      throw new AppError("FORBIDDEN", "You do not have access to this.")
    if (m.status !== "awaiting_admins")
      throw new AppError("CONFLICT", "This request has already been decided.")

    const at = new Date()
    const p = await getProfile(tx, m.userId)
    const name = p?.fullName ?? ""
    const audit = (action: string) =>
      writeAudit(tx, {
        actorId: viewer.userId,
        action,
        subjectType: "research_member",
        subjectId: m.id,
        instituteId: home ? r.instituteId : s?.instituteId,
        data: { researchId: r.id, note: note ?? null },
      })

    if (decision === "refuse") {
      await updateMember(tx, m.id, { status: "declined", respondedAt: at })
      await insertEvent(tx, {
        researchId: r.id,
        actorId: viewer.userId,
        kind: "cross_institute_refused",
        data: { userId: m.userId, name, note: note ?? null },
      })
      await audit("member.cross_institute_refused")
      await mailLead(tx, r, (leadName) =>
        crossInstituteRefused({
          leadName,
          studentName: name,
          adminName: viewer.name,
          note: note ?? null,
          link: teamLink(r.id),
        })
      )
      return
    }

    const bothAgreed =
      (home || m.homeAdminApprovedAt) && (other || m.otherAdminApprovedAt)
    await updateMember(tx, m.id, {
      ...(home && {
        homeAdminApprovedBy: viewer.userId,
        homeAdminApprovedAt: at,
      }),
      ...(other && {
        otherAdminApprovedBy: viewer.userId,
        otherAdminApprovedAt: at,
      }),
      ...(bothAgreed && {
        status: "invited",
        expiresAt: inviteExpiry(at, rules),
      }),
    })
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "cross_institute_approved",
      data: { userId: m.userId, name },
    })
    await audit("member.cross_institute_approved")
    if (bothAgreed && p) {
      const lead = r.leadStudentId
        ? await getProfile(tx, r.leadStudentId)
        : undefined
      await enqueueJob(tx, "email", {
        to: p.email,
        ...coAuthorInvitation({
          studentName: name,
          leadName: lead?.fullName ?? "A student",
          title: r.title,
          days: rules.coAuthorInviteDays,
          link: invitationsLink(),
        }),
      })
    }
  })
}

/** The student's open invitations, soonest expiry first, with who is already on each team. */
export async function myInvitations(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "student")
  const rows = await openInvitationsOf(deps.db, viewer.userId, new Date())
  const members = rows.length
    ? await joinedMembers(
        deps.db,
        rows.map((r) => r.researchId)
      )
    : []
  return rows.map((r) => ({
    ...r,
    team: members
      .filter((m) => m.researchId === r.researchId)
      .map((m) => m.name),
  }))
}

/** The team page: everyone on the team, places used and whether the viewer may change it. */
export async function teamView(deps: Deps, viewer: Viewer, researchId: string) {
  requireRole(viewer, "student")
  const access = await researchAccess(deps.db, researchId, viewer)
  if (access.role !== "lead" && access.role !== "co_author")
    throw new AppError("FORBIDDEN", "You do not have access to this research.")
  const [r, rows, { rules }] = await Promise.all([
    getResearch(deps.db, researchId),
    teamRows(deps.db, researchId),
    readRules(deps),
  ])
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  const live = rows.filter((m) => LIVE_STATUSES.includes(m.status))
  return {
    researchId: r.id,
    title: r.title,
    stage: r.stage,
    canManage: access.canEdit && r.stage === "draft",
    maxStudents: rules.maxStudents,
    inviteDays: rules.coAuthorInviteDays,
    placesUsed: live.length,
    openInvitations: live.filter((m) => m.status !== "joined").length,
    members: rows.map((m) => ({ ...m, you: m.userId === viewer.userId })),
  }
}

/** Students from another institute waiting for this admin's agreement. */
export async function crossInstituteApprovals(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, "institute_admin", instituteId)
  return crossInstituteWaiting(deps.db, instituteId)
}
