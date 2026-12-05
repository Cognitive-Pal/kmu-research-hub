import { requireRole } from "@/domain/authz"
import { daysBetween } from "@/domain/dates"
import { researchByStage } from "../repos/research.server"
import { getRules } from "../repos/rules.server"
import { listSupervisors } from "../repos/staff.server"
import { pendingRequestsAt } from "../repos/supervision.server"
import type { Deps } from "../deps.server"
import type { Stage } from "@/domain/research"
import type { Viewer } from "@/domain/authz"

/** What a live institute's admin watches: requests left waiting, silent supervisors, research this year. */
export async function instituteOverview(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, ["institute_admin", "kmu_admin"], instituteId)
  const now = new Date()
  const [rules, pending, staff, stages] = await Promise.all([
    getRules(deps.db),
    pendingRequestsAt(deps.db, instituteId),
    listSupervisors(deps.db, instituteId),
    researchByStage(deps.db, instituteId, now),
  ])
  return {
    reminderDays: rules.requestReminderDays,
    staleRequests: pending
      .map((r) => ({
        studentName: r.studentName,
        supervisorName: r.supervisorName,
        days: daysBetween(r.createdAt, now),
      }))
      .filter((r) => r.days > rules.requestReminderDays),
    silentSupervisors: staff
      .filter((s) => !s.firstSignInAt && s.waitingRequests > 0)
      .map((s) => ({ name: s.name, waiting: s.waitingRequests })),
    byStage: Object.fromEntries(stages.map((s) => [s.stage, s.n])) as Partial<
      Record<Stage, number>
    >,
  }
}
