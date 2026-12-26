import { karachiYear } from "@/domain/dates"
import { requireRole } from "@/domain/authz"
import { ACTIVE_STAGES, canTransition, researchInput } from "@/domain/research"
import { pickClientRules } from "@/domain/rules"
import { BAND_LABEL } from "@/domain/similarity-bands"
import { normaliseTitle } from "@/domain/text"
import { AppError, pgCode } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import {
  newSupervisionRequest,
  revisedTitleSent,
} from "../mail/templates.server"
import { getInstitute } from "../repos/institutes.server"
import { pendingCosupervisorRequest } from "../repos/cosupervisors.server"
import {
  countMembers,
  deactivateMembers,
  insertMember,
  joinedMembers,
} from "../repos/members.server"
import { getProfile } from "../repos/people.server"
import {
  acceptedThisYear,
  activeResearchOf,
  getResearch,
  insertEvent,
  insertResearch,
  lockResearch,
  researchEventsOf,
  supervisorsWithPlaces,
  updateResearch,
} from "../repos/research.server"
import { getCheck } from "../repos/similarity.server"
import { getSupervisor } from "../repos/staff.server"
import { getStudent } from "../repos/students.server"
import {
  decideRequest,
  insertRequest,
  pendingRequestFor,
} from "../repos/supervision.server"
import { researchAccess } from "./access.server"
import { runCheck, toCheckView } from "./check.server"
import { readRules } from "./rules.server"
import type { Executor, Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { ResearchRow } from "../repos/research.server"
import type { Stage } from "@/domain/research"
import type { Viewer } from "@/domain/authz"

export const MOVED_ON =
  "This research has moved on. Reload to see where it is now."
const STALE = "Someone else changed this research. Reload to see the latest."
const ALREADY_ACTIVE =
  "You already have a research in progress. Open it from your dashboard."
const NO_DETAILS = "Enter your academic details before sending."
const NO_PLACES = "No places left this year"
const NOT_LISTED = "Choose a supervisor from the list."

export const researchLink = (id: string) =>
  `${appEnv().APP_ORIGIN}/my-research/${id}`

async function requireAccess(
  ex: Executor,
  viewer: Viewer,
  id: string,
  right: "canRead" | "canEdit"
) {
  if (!(await researchAccess(ex, id, viewer))[right])
    throw new AppError("FORBIDDEN", "You do not have access to this research.")
}

/** Locks the research and checks that the viewer leads it and that it is in one of `stages`. */
export async function lockOwnResearch(
  tx: Tx,
  viewer: Viewer,
  researchId: string,
  stages: Array<Stage>
): Promise<ResearchRow> {
  await requireAccess(tx, viewer, researchId, "canEdit")
  const r = await lockResearch(tx, researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  if (!stages.includes(r.stage)) throw new AppError("CONFLICT", MOVED_ON)
  return r
}

/**
 * Moves the stage after checking the transition, so no service can skip a step.
 * Leaving the active stages frees every member to start or join another research.
 */
export async function moveStage(
  ex: Executor,
  r: Pick<ResearchRow, "id" | "stage">,
  to: Stage,
  patch: Parameters<typeof updateResearch>[2] = {}
): Promise<void> {
  if (!canTransition(r.stage, to)) throw new AppError("CONFLICT", MOVED_ON)
  await updateResearch(ex, r.id, { ...patch, stage: to })
  if (!ACTIVE_STAGES.includes(to)) await deactivateMembers(ex, r.id)
}

/** Creates the student's draft, or edits it while it is a draft or under revision. */
export async function saveDraft(
  deps: Deps,
  viewer: Viewer,
  input: {
    researchId?: string
    title: string
    keywords: Array<string>
    abstract: string
    expectedVersion?: number
  }
): Promise<{ researchId: string; version: number }> {
  requireRole(viewer, "student")
  const { rules } = await readRules(deps)
  const fields = parseInput(researchInput(rules), input)
  const titleNorm = normaliseTitle(fields.title)
  const stored = { ...fields, abstract: fields.abstract || null }

  if (!input.researchId) {
    const s = await getStudent(deps.db, viewer.userId)
    const inst = s?.instituteId
      ? await getInstitute(deps.db, s.instituteId)
      : undefined
    if (!s || inst?.stage !== "live")
      throw new AppError(
        "FORBIDDEN",
        "Research Hub takes research from students of live institutes. You can still test title similarity."
      )
    try {
      return await deps.db.transaction(async (tx) => {
        const researchId = await insertResearch(tx, {
          instituteId: inst.id,
          programId: s.programId,
          leadStudentId: viewer.userId,
          titleNorm,
          ...stored,
        })
        const at = new Date()
        // The unique index on joined, active members refuses a second active research.
        await insertMember(tx, {
          researchId,
          userId: viewer.userId,
          role: "lead",
          status: "joined",
          active: true,
          crossInstitute: false,
          invitedBy: viewer.userId,
          invitedAt: at,
          respondedAt: at,
        })
        await insertEvent(tx, {
          researchId,
          actorId: viewer.userId,
          kind: "created",
        })
        return { researchId, version: 1 }
      })
    } catch (error) {
      if (pgCode(error) === "23505")
        throw new AppError("CONFLICT", ALREADY_ACTIVE)
      throw error
    }
  }

  const researchId = input.researchId
  return deps.db.transaction(async (tx) => {
    const r = await lockOwnResearch(tx, viewer, researchId, [
      "draft",
      "revision",
    ])
    // Keywords are kept as one line so every event value stays a plain string.
    const was = {
      title: r.title,
      abstract: r.abstract ?? "",
      keywords: r.keywords.join(", "),
    }
    const now = {
      title: fields.title,
      abstract: fields.abstract,
      keywords: fields.keywords.join(", "),
    }
    const changed = (["title", "abstract", "keywords"] as const).filter(
      (f) => was[f] !== now[f]
    )
    const pick = (o: Record<string, string>) =>
      Object.fromEntries(changed.map((f) => [f, o[f] ?? ""]))
    const version = await updateResearch(
      tx,
      researchId,
      { ...stored, titleNorm },
      input.expectedVersion
    )
    if (version === null) throw new AppError("CONFLICT", STALE)
    if (changed.length)
      await insertEvent(tx, {
        researchId,
        actorId: viewer.userId,
        kind: "edited",
        data: { fields: changed, before: pick(was), after: pick(now) },
      })
    return { researchId, version }
  })
}

/** The supervisors a student can send to, with places left this year. */
export async function supervisorOptions(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "student")
  const s = await getStudent(deps.db, viewer.userId)
  if (!s?.instituteId) return []
  const rows = await supervisorsWithPlaces(deps.db, s.instituteId, new Date())
  return rows.map((r) => {
    const placesLeft = Math.max(0, r.places - r.used)
    return {
      userId: r.userId,
      name: r.name,
      designation: r.designation,
      interests: r.interests,
      placesLeft,
      full: placesLeft === 0,
    }
  })
}

/** The research's latest check, or a new one when the title or keywords changed since. */
async function freshCheck(deps: Deps, viewer: Viewer, r: ResearchRow) {
  const c = r.latestCheckId ? await getCheck(deps.db, r.latestCheckId) : null
  if (
    c &&
    c.titleChecked === r.title &&
    c.keywordsChecked.join("\n") === r.keywords.join("\n")
  )
    return { checkId: c.id, band: c.band, overall: c.overall }
  const run = await runCheck(deps, viewer, {
    researchId: r.id,
    title: r.title,
    keywords: r.keywords,
  })
  return { checkId: run.checkId, band: run.band, overall: run.overall }
}

async function readOwnResearch(
  deps: Deps,
  viewer: Viewer,
  id: string,
  right: "canRead" | "canEdit"
) {
  await requireAccess(deps.db, viewer, id, right)
  const r = await getResearch(deps.db, id)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  return r
}

/** A group goes to a supervisor only once every invitation is answered. */
async function requireNoOpenInvitations(ex: Executor, researchId: string) {
  if (await countMembers(ex, researchId, ["invited", "awaiting_admins"]))
    throw new AppError(
      "VALIDATION",
      "Wait until every invitation is answered, or withdraw the open ones."
    )
}

export async function sendToSupervisor(
  deps: Deps,
  viewer: Viewer,
  input: { researchId: string; supervisorId: string }
): Promise<{ requestId: string }> {
  requireRole(viewer, "student")
  const s = await getStudent(deps.db, viewer.userId)
  if (!s?.detailsCompletedAt || !s.instituteId)
    throw new AppError("FORBIDDEN", NO_DETAILS)
  if (!s.programId)
    throw new AppError(
      "FORBIDDEN",
      "Your program is not on Research Hub yet. Ask your institute admin to add it."
    )
  const inst = await getInstitute(deps.db, s.instituteId)
  if (inst?.stage !== "live")
    throw new AppError("FORBIDDEN", "Your institute is not open for research.")

  const r = await readOwnResearch(deps, viewer, input.researchId, "canEdit")
  if (r.stage !== "draft") throw new AppError("CONFLICT", MOVED_ON)
  await requireNoOpenInvitations(deps.db, r.id)
  const sup = await getSupervisor(deps.db, input.supervisorId)
  if (!sup || sup.instituteId !== r.instituteId || sup.deactivatedAt)
    throw new AppError("VALIDATION", NOT_LISTED, { supervisorId: NOT_LISTED })
  if (
    (await acceptedThisYear(deps.db, sup.userId, new Date())) >=
    sup.placesPerSession
  )
    throw new AppError("VALIDATION", `${NO_PLACES}.`, {
      supervisorId: NO_PLACES,
    })

  const check = await freshCheck(deps, viewer, r)
  const [student, supervisor] = await Promise.all([
    getProfile(deps.db, viewer.userId),
    getProfile(deps.db, sup.userId),
  ])
  return deps.db.transaction(async (tx) => {
    const locked = await lockOwnResearch(tx, viewer, r.id, ["draft"])
    // Edited while the check ran: the check no longer matches what would be sent.
    if (locked.version !== r.version) throw new AppError("CONFLICT", STALE)
    await requireNoOpenInvitations(tx, r.id)
    const requestId = await insertRequest(tx, {
      researchId: r.id,
      supervisorId: sup.userId,
    })
    // The library lists it from now on, so it needs a year; approval sets it again.
    await moveStage(tx, locked, "awaiting_supervisor", {
      year: karachiYear(new Date()),
      // The draft may be older than the student's program choice; the Research ID needs it.
      programId: s.programId,
    })
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "sent",
      data: { requestId, supervisorId: sup.userId, checkId: check.checkId },
    })
    await enqueueJob(tx, "email", {
      to: supervisor!.email,
      ...newSupervisionRequest({
        supervisorName: supervisor!.fullName,
        studentName: student!.fullName,
        title: r.title,
        band: BAND_LABEL[check.band],
        score: check.overall,
        link: `${appEnv().APP_ORIGIN}/supervisor?request=${requestId}`,
      }),
    })
    await enqueueJob(tx, "embed_research", { researchId: r.id })
    return { requestId }
  })
}

/** Takes a pending request back; the research returns to draft. */
export async function withdrawRequest(
  deps: Deps,
  viewer: Viewer,
  researchId: string
): Promise<void> {
  requireRole(viewer, "student")
  await deps.db.transaction(async (tx) => {
    const r = await lockOwnResearch(tx, viewer, researchId, [
      "awaiting_supervisor",
    ])
    const req = await pendingRequestFor(tx, researchId)
    if (req) await decideRequest(tx, req.id, "withdrawn")
    await moveStage(tx, r, "draft")
    await insertEvent(tx, {
      researchId,
      actorId: viewer.userId,
      kind: "withdrawn",
      data: { requestId: req?.id ?? null },
    })
  })
}

/** Sends a revised title back to the supervisor, with a check on the new wording. */
export async function resendAfterRevision(
  deps: Deps,
  viewer: Viewer,
  researchId: string
): Promise<void> {
  requireRole(viewer, "student")
  const r = await readOwnResearch(deps, viewer, researchId, "canEdit")
  if (r.stage !== "revision" || !r.supervisorId)
    throw new AppError("CONFLICT", MOVED_ON)
  const check = await freshCheck(deps, viewer, r)
  const [student, supervisor] = await Promise.all([
    getProfile(deps.db, viewer.userId),
    getProfile(deps.db, r.supervisorId),
  ])
  await deps.db.transaction(async (tx) => {
    const locked = await lockOwnResearch(tx, viewer, researchId, ["revision"])
    await moveStage(tx, locked, "accepted", { revisionNote: null })
    await insertEvent(tx, {
      researchId,
      actorId: viewer.userId,
      kind: "sent",
      data: { afterRevision: true, checkId: check.checkId },
    })
    await enqueueJob(tx, "email", {
      to: supervisor!.email,
      ...revisedTitleSent({
        supervisorName: supervisor!.fullName,
        studentName: student!.fullName,
        title: locked.title,
        link: `${appEnv().APP_ORIGIN}/supervisor/review`,
      }),
    })
  })
}

/** Everything the research page shows a member: status, latest report, notes and history. */
export async function researchView(
  deps: Deps,
  viewer: Viewer,
  researchId: string
) {
  requireRole(viewer, "student")
  const r = await readOwnResearch(deps, viewer, researchId, "canRead")
  const [
    check,
    supervisor,
    coSupervisor,
    pending,
    events,
    members,
    openInvitations,
    access,
    { rules },
    outsideRequest,
  ] = await Promise.all([
    r.latestCheckId ? getCheck(deps.db, r.latestCheckId) : undefined,
    r.supervisorId ? getProfile(deps.db, r.supervisorId) : undefined,
    r.coSupervisorId ? getProfile(deps.db, r.coSupervisorId) : undefined,
    pendingRequestFor(deps.db, r.id),
    researchEventsOf(deps.db, r.id),
    joinedMembers(deps.db, [r.id]),
    countMembers(deps.db, r.id, ["invited", "awaiting_admins"]),
    researchAccess(deps.db, r.id, viewer),
    readRules(deps),
    pendingCosupervisorRequest(deps.db, r.id),
  ])
  const waitingOn = pending
    ? await getProfile(deps.db, pending.supervisorId)
    : undefined
  const lastDecline = events.findLast((e) => e.kind === "declined")
  return {
    research: {
      id: r.id,
      title: r.title,
      keywords: r.keywords,
      abstract: r.abstract ?? "",
      stage: r.stage,
      version: r.version,
      researchCode: r.researchCode,
      revisionNote: r.revisionNote,
      rejectNote: r.rejectNote,
      createdAt: r.createdAt,
      acceptedAt: r.acceptedAt,
      approvedAt: r.approvedAt,
    },
    canEdit: access.canEdit,
    team: members.map((m) => ({
      userId: m.userId,
      name: m.name,
      lead: m.role === "lead",
    })),
    openInvitations,
    supervisorName: supervisor?.fullName ?? null,
    coSupervisorName: coSupervisor?.fullName ?? null,
    // An outside co-supervisor waits for the institute admin; students see that honestly.
    pendingCoSupervisor: outsideRequest
      ? { name: outsideRequest.name, organisation: outsideRequest.organisation }
      : null,
    pending: pending
      ? { supervisorName: waitingOn?.fullName ?? "", since: pending.createdAt }
      : null,
    declineReason:
      r.stage === "draft" && lastDecline
        ? {
            by: lastDecline.actorName ?? "Your supervisor",
            reason: String(lastDecline.data?.reason ?? ""),
          }
        : null,
    check: check ? toCheckView(check) : null,
    events,
    rules: pickClientRules(rules),
  }
}

/** The student's research in progress, for the dashboard; null when there is none. */
export async function myResearch(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "student")
  const r = await activeResearchOf(deps.db, viewer.userId)
  return r ? researchView(deps, viewer, r.id) : null
}

/** What the new-research page needs: the student's open research, supervisors and limits. */
export async function newResearchOptions(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "student")
  const [active, supervisors, { rules }, s] = await Promise.all([
    activeResearchOf(deps.db, viewer.userId),
    supervisorOptions(deps, viewer),
    readRules(deps),
    getStudent(deps.db, viewer.userId),
  ])
  return {
    activeResearchId: active?.id ?? null,
    // Why the student cannot send yet: no academic details, or an institute outside Research Hub.
    blocker: !s?.detailsCompletedAt
      ? ("details" as const)
      : !s.instituteId
        ? ("institute" as const)
        : null,
    supervisors,
    rules: pickClientRules(rules),
  }
}
