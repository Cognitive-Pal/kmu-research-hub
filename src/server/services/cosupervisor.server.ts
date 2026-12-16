import { requireRole } from "@/domain/authz"
import {
  addKmuCoSupervisorInput,
  decideOutsideInput,
  outsideCoSupervisorInput,
  researchIdInput,
  searchCoSupervisorsInput,
} from "@/domain/cosupervisor"
import { AppError } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import {
  coSupervisorAdded,
  coSupervisorJoinedMail,
  outsideCoSupervisorRefused,
  outsideCoSupervisorRequested,
} from "../mail/templates.server"
import { writeAudit } from "../repos/audit.server"
import {
  coSupervisedRows,
  decideCosupervisorRequest,
  getCosupervisorRequest,
  insertCosupervisorRequest,
  lockCosupervisorRequest,
  pendingCosupervisorRequest,
  pendingOutsideRequests,
  searchSupervisors,
} from "../repos/cosupervisors.server"
import { getInstitute } from "../repos/institutes.server"
import { joinedMembers } from "../repos/members.server"
import { getProfile, instituteAdminEmails } from "../repos/people.server"
import {
  getResearch,
  insertEvent,
  lockResearch,
  updateResearch,
} from "../repos/research.server"
import { getCheck } from "../repos/similarity.server"
import { getSupervisor } from "../repos/staff.server"
import { researchAccess } from "./access.server"
import { toCheckView } from "./check.server"
import { MOVED_ON, researchLink } from "./research.server"
import { readRules } from "./rules.server"
import { inviteOutsideCoSupervisor } from "./staff.server"
import { lockSupervisedResearch } from "./supervision.server"
import type { Tx } from "../db/client.server"
import type { Deps } from "../deps.server"
import type { ResearchRow } from "../repos/research.server"
import type { Stage } from "@/domain/research"
import type { Viewer } from "@/domain/authz"
import type { z } from "zod"

/** A co-supervisor joins once the main supervisor has accepted the research. */
const COSUPERVISED_STAGES: Array<Stage> = [
  "accepted",
  "revision",
  "title_approved",
]
const HAS_ONE = "This research already has a co-supervisor."

/** Spec 6.5 allows one; the rule is stored so KMU can see it, the single column enforces it. */
async function requireRoomForCoSupervisor(deps: Deps, r: ResearchRow) {
  const { rules } = await readRules(deps)
  if (r.coSupervisorId || rules.maxCoSupervisors < 1)
    throw new AppError("VALIDATION", HAS_ONE)
}

/** Sets the co-supervisor, records it and tells them and the students. */
async function linkCoSupervisor(
  tx: Tx,
  r: ResearchRow,
  actorId: string,
  coSupervisor: { id: string; name: string; email: string } | null,
  mailCoSupervisor: boolean
) {
  await updateResearch(tx, r.id, { coSupervisorId: coSupervisor?.id ?? null })
  await insertEvent(tx, {
    researchId: r.id,
    actorId,
    kind: coSupervisor ? "co_supervisor_added" : "co_supervisor_removed",
    data: coSupervisor
      ? { userId: coSupervisor.id, name: coSupervisor.name }
      : {},
  })
  if (!coSupervisor) return
  const supervisor = r.supervisorId
    ? await getProfile(tx, r.supervisorId)
    : undefined
  if (mailCoSupervisor)
    await enqueueJob(tx, "email", {
      to: coSupervisor.email,
      ...coSupervisorAdded({
        name: coSupervisor.name,
        supervisorName: supervisor?.fullName ?? "The supervisor",
        title: r.title,
        link: researchLink(r.id),
      }),
    })
  for (const m of await joinedMembers(tx, [r.id]))
    await enqueueJob(tx, "email", {
      to: m.email,
      ...coSupervisorJoinedMail({
        studentName: m.name,
        coSupervisorName: coSupervisor.name,
        title: r.title,
        link: researchLink(r.id),
      }),
    })
}

/** KMU faculty the main supervisor can add, by name, interest or skill, with places left this year. */
export async function searchCoSupervisors(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof searchCoSupervisorsInput>
) {
  const { researchId, query } = parseInput(searchCoSupervisorsInput, input)
  const r = await getResearch(deps.db, researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  requireRole(viewer, "supervisor", r.instituteId)
  if (r.supervisorId !== viewer.userId)
    throw new AppError(
      "FORBIDDEN",
      "Only the main supervisor adds a co-supervisor."
    )
  const rows = await searchSupervisors(deps.db, {
    query,
    exceptUserId: viewer.userId,
    now: new Date(),
  })
  return rows.map(({ places, used, ...s }) => ({
    ...s,
    placesLeft: Math.max(0, places - used),
  }))
}

export async function addKmuCoSupervisor(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof addKmuCoSupervisorInput>
): Promise<void> {
  const { researchId, userId } = parseInput(addKmuCoSupervisorInput, input)
  await deps.db.transaction(async (tx) => {
    const r = await lockSupervisedResearch(
      tx,
      viewer,
      researchId,
      COSUPERVISED_STAGES
    )
    await requireRoomForCoSupervisor(deps, r)
    const s = await getSupervisor(tx, userId)
    const inst = s ? await getInstitute(tx, s.instituteId) : undefined
    const p = await getProfile(tx, userId)
    if (
      !s ||
      s.deactivatedAt ||
      inst?.stage !== "live" ||
      !p ||
      userId === viewer.userId
    )
      throw new AppError("VALIDATION", "Choose a supervisor from the list.")
    await linkCoSupervisor(
      tx,
      r,
      viewer.userId,
      { id: p.id, name: p.fullName, email: p.email },
      true
    )
  })
}

/** Asks the research's institute admin to approve a co-supervisor from outside KMU. */
export async function requestOutsideCoSupervisor(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof outsideCoSupervisorInput>
): Promise<{ requestId: string }> {
  const { researchId, ...person } = parseInput(outsideCoSupervisorInput, input)
  return deps.db.transaction(async (tx) => {
    const r = await lockSupervisedResearch(
      tx,
      viewer,
      researchId,
      COSUPERVISED_STAGES
    )
    await requireRoomForCoSupervisor(deps, r)
    if (await pendingCosupervisorRequest(tx, r.id))
      throw new AppError(
        "VALIDATION",
        "A request for an outside co-supervisor is already waiting for the institute admin."
      )
    const requestId = await insertCosupervisorRequest(tx, {
      researchId: r.id,
      ...person,
      requestedBy: viewer.userId,
    })
    await insertEvent(tx, {
      researchId: r.id,
      actorId: viewer.userId,
      kind: "co_supervisor_requested",
      data: { name: person.name, organisation: person.organisation },
    })
    const mail = outsideCoSupervisorRequested({
      supervisorName: viewer.name,
      name: person.name,
      organisation: person.organisation,
      title: r.title,
      reason: person.reason,
      link: `${appEnv().APP_ORIGIN}/admin/approvals`,
    })
    for (const to of await instituteAdminEmails(tx, r.instituteId))
      await enqueueJob(tx, "email", { to, ...mail })
    return { requestId }
  })
}

/** The research's institute admin approves (an account is invited) or refuses (the supervisor is told). */
export async function decideOutsideCoSupervisor(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof decideOutsideInput>
): Promise<void> {
  const { requestId, decision, note } = parseInput(decideOutsideInput, input)
  const req = await getCosupervisorRequest(deps.db, requestId)
  if (!req) throw new AppError("NOT_FOUND", "Request not found.")
  const r = await getResearch(deps.db, req.researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  requireRole(viewer, "institute_admin", r.instituteId)

  /** Locks the request and research again inside the writing transaction. */
  const lockPending = async (tx: Tx) => {
    const locked = await lockCosupervisorRequest(tx, requestId)
    if (locked?.status !== "pending")
      throw new AppError("CONFLICT", "This request has already been decided.")
    const research = await lockResearch(tx, req.researchId)
    if (!research || !COSUPERVISED_STAGES.includes(research.stage))
      throw new AppError("CONFLICT", MOVED_ON)
    return research
  }
  const audit = (tx: Tx, action: string) =>
    writeAudit(tx, {
      actorId: viewer.userId,
      action,
      subjectType: "cosupervisor_request",
      subjectId: requestId,
      instituteId: r.instituteId,
      data: { researchId: r.id, note: note ?? null },
    })

  if (decision === "refuse") {
    await deps.db.transaction(async (tx) => {
      const research = await lockPending(tx)
      await decideCosupervisorRequest(tx, requestId, {
        status: "refused",
        decidedBy: viewer.userId,
        note: note ?? null,
      })
      await insertEvent(tx, {
        researchId: research.id,
        actorId: viewer.userId,
        kind: "co_supervisor_refused",
        data: { name: req.name },
      })
      await audit(tx, "cosupervisor.refused")
      const supervisor = await getProfile(tx, req.requestedBy)
      if (supervisor)
        await enqueueJob(tx, "email", {
          to: supervisor.email,
          ...outsideCoSupervisorRefused({
            supervisorName: supervisor.fullName,
            name: req.name,
            adminName: viewer.name,
            note: note ?? null,
            link: researchLink(research.id),
          }),
        })
    })
    return
  }

  const supervisor = await getProfile(deps.db, req.requestedBy)
  await inviteOutsideCoSupervisor(
    deps,
    viewer,
    {
      fullName: req.name,
      email: req.email,
      supervisorName: supervisor?.fullName ?? "Your colleague",
      title: r.title,
    },
    async (tx, userId) => {
      const research = await lockPending(tx)
      await requireRoomForCoSupervisor(deps, research)
      await decideCosupervisorRequest(tx, requestId, {
        status: "approved",
        decidedBy: viewer.userId,
        note: note ?? null,
      })
      await audit(tx, "cosupervisor.approved")
      // The invitation email introduces them; only the students get a separate note.
      await linkCoSupervisor(
        tx,
        research,
        viewer.userId,
        { id: userId, name: req.name, email: req.email },
        false
      )
    }
  )
}

export async function removeCoSupervisor(
  deps: Deps,
  viewer: Viewer,
  input: z.input<typeof researchIdInput>
): Promise<void> {
  const { researchId } = parseInput(researchIdInput, input)
  await deps.db.transaction(async (tx) => {
    const r = await lockSupervisedResearch(
      tx,
      viewer,
      researchId,
      COSUPERVISED_STAGES
    )
    if (!r.coSupervisorId)
      throw new AppError("CONFLICT", "This research has no co-supervisor.")
    await linkCoSupervisor(tx, r, viewer.userId, null, false)
  })
}

/** Research the viewer co-supervises: KMU faculty or an outside co-supervisor. */
export async function coSupervisedList(deps: Deps, viewer: Viewer) {
  requireRole(viewer, ["supervisor", "external_cosupervisor"])
  return coSupervisedRows(deps.db, viewer.userId)
}

/** Outside co-supervisor requests waiting for this admin's decision. */
export async function outsideCoSupervisorApprovals(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, "institute_admin", instituteId)
  return pendingOutsideRequests(deps.db, instituteId)
}

/** What the main supervisor sees of the co-supervisor: who it is, or the request waiting for the admin. */
export async function coSupervisorPanel(
  deps: Deps,
  viewer: Viewer,
  researchId: string
) {
  const r = await getResearch(deps.db, researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  requireRole(viewer, "supervisor", r.instituteId)
  if (r.supervisorId !== viewer.userId)
    throw new AppError("FORBIDDEN", "Only the main supervisor sees this.")
  const [co, sup, pending] = await Promise.all([
    r.coSupervisorId ? getProfile(deps.db, r.coSupervisorId) : undefined,
    r.coSupervisorId ? getSupervisor(deps.db, r.coSupervisorId) : undefined,
    pendingCosupervisorRequest(deps.db, r.id),
  ])
  const inst = sup ? await getInstitute(deps.db, sup.instituteId) : undefined
  return {
    canChange: COSUPERVISED_STAGES.includes(r.stage),
    coSupervisor: co
      ? {
          name: co.fullName,
          sub: sup ? `${sup.designation} · ${inst?.code ?? ""}` : "Outside KMU",
        }
      : null,
    pending: pending
      ? {
          name: pending.name,
          organisation: pending.organisation,
          since: pending.createdAt,
        }
      : null,
  }
}

/** The co-supervisor's read-only view of a research: the title, the report and who is on it. */
export async function coSupervisedView(
  deps: Deps,
  viewer: Viewer,
  researchId: string
) {
  const access = await researchAccess(deps.db, researchId, viewer)
  if (access.role !== "co_supervisor")
    throw new AppError("FORBIDDEN", "You do not have access to this research.")
  const r = await getResearch(deps.db, researchId)
  if (!r) throw new AppError("NOT_FOUND", "Research not found.")
  const [supervisor, check, members, inst, { rules }] = await Promise.all([
    r.supervisorId ? getProfile(deps.db, r.supervisorId) : undefined,
    r.latestCheckId ? getCheck(deps.db, r.latestCheckId) : undefined,
    joinedMembers(deps.db, [r.id]),
    getInstitute(deps.db, r.instituteId),
    readRules(deps),
  ])
  return {
    research: {
      id: r.id,
      title: r.title,
      abstract: r.abstract ?? "",
      keywords: r.keywords,
      stage: r.stage,
      researchCode: r.researchCode,
    },
    institute: inst?.name ?? "",
    supervisorName: supervisor?.fullName ?? null,
    team: members.map((m) => ({
      name: m.name,
      sub: [m.programCode, m.batch].filter(Boolean).join(" · "),
    })),
    check: check ? toCheckView(check) : null,
    bands: { warnAt: rules.warnAt, blockAt: rules.blockAt },
  }
}
