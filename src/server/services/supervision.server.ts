import { requireRole } from "@/domain/authz"
import { karachiYear } from "@/domain/dates"
import {
  approveInput,
  confirmStudentInput,
  declineReason,
  noteInput,
} from "@/domain/supervision"
import { listNames, mixNote } from "@/domain/team"
import { AppError } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import {
  requestAcceptedMail,
  requestDeclinedMail,
  revisionAskedMail,
  titleApprovedMail,
  titleRejectedMail,
} from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import { getFile } from "../repos/files.server"
import { getInstitute, getProgram } from "../repos/institutes.server"
import { joinedMembers } from "../repos/members.server"
import { getProfile } from "../repos/people.server"
import {
  acceptedThisYear,
  getResearch,
  insertEvent,
  lockResearch,
  lockSupervisor,
  researchEventsOf,
  studentsToConfirm,
  supervisedRows,
} from "../repos/research.server"
import { getCheck } from "../repos/similarity.server"
import { getSupervisor } from "../repos/staff.server"
import { getStudent } from "../repos/students.server"
import {
  confirmationsFor,
  decideRequest,
  getRequest,
  inboxRows,
  insertConfirmation,
  lockRequest,
  markFirstConfirmed,
} from "../repos/supervision.server"
import { toCheckView } from "./check.server"
import { issueResearchId } from "./research-id.server"
import { readRules } from "./rules.server"
import { MOVED_ON, moveStage, researchLink } from "./research.server"
import type { Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { Mail } from "../mail/templates.server"
import type { ResearchRow } from "../repos/research.server"
import type { Stage } from "@/domain/research"
import type { Viewer } from "@/domain/authz"
import type { ApproveInput, NoteInput } from "@/domain/supervision"

const NOT_YOURS = "This request is not addressed to you."
const CARD_URL_SECONDS = 300

/** Supervisor of this research, at its institute. */
function requireSupervisorOf(
  viewer: Viewer,
  r: Pick<ResearchRow, "instituteId">,
  supervisorId: string | null
) {
  requireRole(viewer, "supervisor", r.instituteId)
  if (supervisorId !== viewer.userId) throw new AppError("FORBIDDEN", NOT_YOURS)
}

/** Locks a pending request and its research for a decision by the request's supervisor. */
async function lockPendingRequest(tx: Tx, viewer: Viewer, requestId: string) {
  const req = await lockRequest(tx, requestId)
  if (!req) throw new AppError("NOT_FOUND", "Request not found.")
  const r = await lockResearch(tx, req.researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  requireSupervisorOf(viewer, r, req.supervisorId)
  if (req.status !== "pending") throw new AppError("CONFLICT", MOVED_ON)
  return { req, r }
}

/** Locks research the viewer supervises, in one of `stages`. */
export async function lockSupervisedResearch(
  tx: Tx,
  viewer: Viewer,
  researchId: string,
  stages: Array<Stage>
) {
  const r = await lockResearch(tx, researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  requireSupervisorOf(viewer, r, r.supervisorId)
  if (!stages.includes(r.stage)) throw new AppError("CONFLICT", MOVED_ON)
  return r
}

/** Queues an email to every joined member of the research. */
async function mailStudents(
  tx: Tx,
  r: ResearchRow,
  compose: (studentName: string) => Mail
) {
  for (const m of await joinedMembers(tx, [r.id]))
    await enqueueJob(tx, "email", { to: m.email, ...compose(m.name) })
}

/** What the supervisor sees of a team at a glance. */
function groupSummary(
  members: Array<{
    name: string
    programName: string | null
    batch: string | null
  }>
) {
  return {
    size: members.length,
    memberNames: members.map((m) => m.name),
    names: listNames(members.map((m) => m.name)),
    mixNote: mixNote(
      members.map((m) => ({
        name: m.name,
        programName: m.programName ?? "",
        batch: m.batch,
      }))
    ),
  }
}

export async function requestsInbox(
  deps: Deps,
  viewer: Viewer,
  input: { status: "pending" | "decided" }
) {
  requireRole(viewer, "supervisor")
  const rows = await inboxRows(deps.db, viewer.userId, input.status)
  const members = rows.length
    ? await joinedMembers(
        deps.db,
        rows.map((r) => r.researchId)
      )
    : []
  return rows.map((r) => ({
    requestId: r.requestId,
    researchId: r.researchId,
    status: r.status,
    stage: r.stage,
    student: {
      name: r.studentName,
      program: r.program,
      semester: r.semester,
      enrollmentNo: r.enrollmentNo,
    },
    title: r.title,
    keywords: r.keywords,
    band: r.band,
    score: r.score,
    when: r.decidedAt ?? r.createdAt,
    group: groupSummary(members.filter((m) => m.researchId === r.researchId)),
  }))
}

/** What a supervisor checks before confirming a student: their academic details and card photo. */
async function studentCard(deps: Deps, userId: string) {
  const [p, s] = await Promise.all([
    getProfile(deps.db, userId),
    getStudent(deps.db, userId),
  ])
  const [inst, prog, card] = await Promise.all([
    s?.instituteId ? getInstitute(deps.db, s.instituteId) : undefined,
    s?.programId ? getProgram(deps.db, s.programId) : undefined,
    s?.cardPhotoFileId ? getFile(deps.db, s.cardPhotoFileId) : undefined,
  ])
  return {
    id: userId,
    name: p?.fullName ?? "",
    email: p?.email ?? "",
    mobile: p?.mobile ?? null,
    institute: inst?.name ?? s?.otherInstituteName ?? "",
    program: prog?.name ?? s?.otherProgramName ?? null,
    programCode: prog?.code ?? null,
    semester: s?.semester ?? null,
    batch: s?.batch ?? null,
    enrollmentNo: s?.enrollmentNo ?? null,
    registrationNo: s?.registrationNo ?? null,
    cnic: p?.cnic ?? null,
    cardPhotoUrl: card
      ? await deps.ports.storage.presignGet(card.objectKey, {
          expiresIn: CARD_URL_SECONDS,
          fileName: card.fileName,
        })
      : null,
  }
}

/** The lead student, the research, the latest report and the history: what every decision is made on. */
async function caseFile(
  deps: Deps,
  r: ResearchRow & { leadStudentId: string }
) {
  const [student, check, history, members] = await Promise.all([
    studentCard(deps, r.leadStudentId),
    r.latestCheckId ? getCheck(deps.db, r.latestCheckId) : undefined,
    researchEventsOf(deps.db, r.id),
    joinedMembers(deps.db, [r.id]),
  ])
  return {
    research: {
      id: r.id,
      title: r.title,
      keywords: r.keywords,
      abstract: r.abstract ?? "",
      stage: r.stage,
      researchCode: r.researchCode,
      revisionNote: r.revisionNote,
      permission: r.permission,
    },
    student,
    team: members.map((m) => m.name),
    check: check ? toCheckView(check) : null,
    history,
  }
}

async function readSupervised(deps: Deps, viewer: Viewer, researchId: string) {
  const r = await getResearch(deps.db, researchId)
  if (!r?.leadStudentId) throw new AppError("NOT_FOUND", "Research not found.")
  requireSupervisorOf(viewer, r, r.supervisorId)
  return { ...r, leadStudentId: r.leadStudentId }
}

export async function requestDetail(
  deps: Deps,
  viewer: Viewer,
  requestId: string
) {
  const req = await getRequest(deps.db, requestId)
  if (!req) throw new AppError("NOT_FOUND", "Request not found.")
  const r = await getResearch(deps.db, req.researchId)
  if (!r?.leadStudentId) throw new AppError("NOT_FOUND", "Research not found.")
  requireSupervisorOf(viewer, r, req.supervisorId)
  const [file, confirmations, members] = await Promise.all([
    caseFile(deps, { ...r, leadStudentId: r.leadStudentId }),
    confirmationsFor(deps.db, requestId),
    joinedMembers(deps.db, [r.id]),
  ])
  return {
    ...file,
    request: {
      id: req.id,
      status: req.status,
      createdAt: req.createdAt,
      declineReason: req.declineReason,
    },
    group: groupSummary(members),
    /** Every joined member, lead first: the supervisor confirms each one before accepting. */
    members: await Promise.all(
      members.map(async (m) => ({
        ...(await studentCard(deps, m.userId)),
        lead: m.role === "lead",
        confirmedAt:
          confirmations.find((c) => c.studentId === m.userId)?.confirmedAt ??
          null,
      }))
    ),
  }
}

/** A title the viewer supervises, for the review page. */
export async function reviewDetail(
  deps: Deps,
  viewer: Viewer,
  researchId: string
) {
  return caseFile(deps, await readSupervised(deps, viewer, researchId))
}

const REVIEW_STAGES: Array<Stage> = ["accepted", "revision"]
const STUDENT_STAGES: Array<Stage> = [
  "accepted",
  "revision",
  "title_approved",
  "completed",
]

/** "review": titles waiting for a decision or a revision; "students": everyone the viewer supervises. */
export async function supervisedResearch(
  deps: Deps,
  viewer: Viewer,
  input: { view: "review" | "students" }
) {
  requireRole(viewer, "supervisor")
  return supervisedRows(
    deps.db,
    viewer.userId,
    input.view === "review" ? REVIEW_STAGES : STUDENT_STAGES
  )
}

/** Places used this calendar year against the supervisor's places (the number students see), and the reminder age. */
export async function myPlaces(deps: Deps, viewer: Viewer) {
  requireRole(viewer, "supervisor")
  const [s, used, { rules }] = await Promise.all([
    getSupervisor(deps.db, viewer.userId),
    acceptedThisYear(deps.db, viewer.userId, new Date()),
    readRules(deps),
  ])
  return {
    used,
    places: s?.placesPerSession ?? 0,
    reminderDays: rules.requestReminderDays,
    bands: { warnAt: rules.warnAt, blockAt: rules.blockAt },
  }
}

/** Spec D12: the supervisor confirms each student is theirs before accepting. */
export async function confirmStudent(
  deps: Deps,
  viewer: Viewer,
  input: { requestId: string; studentId: string }
): Promise<void> {
  const { requestId, studentId } = parseInput(confirmStudentInput, input)
  await deps.db.transaction(async (tx) => {
    const { r } = await lockPendingRequest(tx, viewer, requestId)
    const student = (await joinedMembers(tx, [r.id])).find(
      (m) => m.userId === studentId
    )
    if (!student)
      throw new AppError("VALIDATION", "This student is not on this request.")
    const made = await insertConfirmation(tx, {
      requestId,
      studentId,
      confirmedBy: viewer.userId,
    })
    if (!made) return
    await markFirstConfirmed(tx, studentId, viewer.userId)
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "student_confirmed",
      data: { studentId, name: student.name },
    })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "student.confirmed",
      subjectType: "student",
      subjectId: studentId,
      instituteId: r.instituteId,
      data: { requestId },
    })
  })
}

export async function acceptRequest(
  deps: Deps,
  viewer: Viewer,
  requestId: string
): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const { req, r } = await lockPendingRequest(tx, viewer, requestId)
    const confirmed = new Set(
      (await confirmationsFor(tx, requestId)).map((c) => c.studentId)
    )
    const ids = await studentsToConfirm(tx, r.id)
    if (ids.some((id) => !confirmed.has(id)))
      throw new AppError("VALIDATION", "Confirm every student first.")
    const sup = await lockSupervisor(tx, viewer.userId)
    const at = new Date()
    if (
      !sup ||
      (await acceptedThisYear(tx, viewer.userId, at)) >= sup.placesPerSession
    )
      throw new AppError(
        "VALIDATION",
        "No places left this year. Raise your places in your profile or decline."
      )
    await decideRequest(tx, req.id, "accepted")
    await moveStage(tx, r, "accepted", {
      supervisorId: viewer.userId,
      acceptedAt: at,
    })
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "accepted",
      data: { requestId },
    })
    await mailStudents(tx, r, (studentName) =>
      requestAcceptedMail({
        studentName,
        supervisorName: viewer.name,
        title: r.title,
        link: researchLink(r.id),
      })
    )
  })
}

export async function declineRequest(
  deps: Deps,
  viewer: Viewer,
  requestId: string,
  reason: string
): Promise<void> {
  const text = parseInput(declineReason, reason)
  await deps.db.transaction(async (tx) => {
    const { req, r } = await lockPendingRequest(tx, viewer, requestId)
    await decideRequest(tx, req.id, "declined", text)
    await moveStage(tx, r, "draft")
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "declined",
      data: { requestId, reason: text },
    })
    await mailStudents(tx, r, (studentName) =>
      requestDeclinedMail({
        studentName,
        supervisorName: viewer.name,
        title: r.title,
        reason: text,
        link: researchLink(r.id),
      })
    )
  })
}

const PERMISSION_NEEDED =
  "This title is blocked. Tick the permission box and give a reason of at least 20 characters."

/** Approves the title and issues its permanent Research ID. A blocked title needs explicit permission. */
/** The lead's program, for research drafted before they had chosen one. */
async function leadProgramId(tx: Tx, r: ResearchRow) {
  const s = r.leadStudentId ? await getStudent(tx, r.leadStudentId) : undefined
  return s?.instituteId === r.instituteId ? s.programId : null
}

export async function approveTitle(
  deps: Deps,
  viewer: Viewer,
  input: ApproveInput
): Promise<{ researchCode: string }> {
  const data = parseInput(approveInput, input)
  return deps.db.transaction(async (tx) => {
    const r = await lockSupervisedResearch(tx, viewer, data.researchId, [
      "accepted",
    ])
    const check = r.latestCheckId ? await getCheck(tx, r.latestCheckId) : null
    const at = new Date()
    const blocked = check?.band === "blocked"
    if (blocked && (!data.allowBlocked || !data.permissionReason))
      throw new AppError("VALIDATION", PERMISSION_NEEDED, {
        permissionReason: PERMISSION_NEEDED,
      })
    const permission =
      blocked && data.permissionReason
        ? {
            by: viewer.userId,
            reason: data.permissionReason,
            score: check.overall,
            at: at.toISOString(),
          }
        : null
    const programId = r.programId ?? (await leadProgramId(tx, r))
    const researchCode = await issueResearchId(tx, { ...r, programId }, at)
    await moveStage(tx, r, "title_approved", {
      researchCode,
      programId,
      approvedAt: at,
      year: karachiYear(at),
      permission,
    })
    if (permission)
      await insertEvent(tx, {
        researchId: r.id,
        actorId: viewer.userId,
        kind: "permission_granted",
        data: { reason: permission.reason, score: permission.score },
      })
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "approved",
      data: { researchCode },
    })
    await mailStudents(tx, r, (studentName) =>
      titleApprovedMail({
        studentName,
        researchCode,
        title: r.title,
        link: researchLink(r.id),
      })
    )
    // The title may have changed during a revision since the last embedding.
    await enqueueJob(tx, "embed_research", { researchId: r.id })
    return { researchCode }
  })
}

export async function askRevision(
  deps: Deps,
  viewer: Viewer,
  input: NoteInput
): Promise<void> {
  const { researchId, note } = parseInput(noteInput, input)
  await deps.db.transaction(async (tx) => {
    const r = await lockSupervisedResearch(tx, viewer, researchId, ["accepted"])
    await moveStage(tx, r, "revision", { revisionNote: note })
    await insertEvent(tx, {
      researchId,
      actorId: viewer.userId,
      kind: "revision_requested",
      data: { note },
    })
    await mailStudents(tx, r, (studentName) =>
      revisionAskedMail({
        studentName,
        supervisorName: viewer.name,
        title: r.title,
        note,
        link: researchLink(r.id),
      })
    )
  })
}

export async function rejectTitle(
  deps: Deps,
  viewer: Viewer,
  input: NoteInput
): Promise<void> {
  const { researchId, note } = parseInput(noteInput, input)
  await deps.db.transaction(async (tx) => {
    const r = await lockSupervisedResearch(tx, viewer, researchId, ["accepted"])
    await moveStage(tx, r, "rejected", { rejectNote: note })
    await insertEvent(tx, {
      researchId,
      actorId: viewer.userId,
      kind: "rejected",
      data: { note },
    })
    await mailStudents(tx, r, (studentName) =>
      titleRejectedMail({
        studentName,
        supervisorName: viewer.name,
        title: r.title,
        note,
        link: `${appEnv().APP_ORIGIN}/home`,
      })
    )
  })
}
