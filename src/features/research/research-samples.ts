import { SAMPLE } from "@/components/rh"
import { sampleCheck } from "@/components/app/similarity-report"
import { DEFAULT_RULES, pickClientRules } from "@/domain/rules"
import type { ResearchView, SupervisorOption } from "./research.queries"

const day = new Date(2026, 11, 5)

/**
 * A student's research as skeletons draw it: approved, with a supervisor, a check and a short
 * history. What a page already knows (a title, a stage) can be laid over it.
 */
export function sampleResearchView(
  known: Partial<ResearchView["research"]> = {}
): ResearchView {
  return {
    research: {
      id: "sample",
      title: SAMPLE.title,
      keywords: ["low back pain", "nurses", "core stability"],
      abstract: SAMPLE.abstract,
      stage: "title_approved",
      version: 1,
      researchCode: SAMPLE.researchId,
      revisionNote: null,
      rejectNote: null,
      createdAt: day,
      acceptedAt: day,
      approvedAt: day,
      ...known,
    },
    canEdit: false,
    team: [{ userId: "sample", name: SAMPLE.student, lead: true }],
    openInvitations: 0,
    supervisorName: SAMPLE.supervisor,
    coSupervisorName: null,
    pendingCoSupervisor: null,
    pending: null,
    declineReason: null,
    check: { ...sampleCheck(1), checkId: "sample", band: "original", at: day },
    events: (["sent", "approved"] as const).map((kind, i) => ({
      id: `sample-${i}`,
      kind,
      data: null,
      at: day,
      actorName: SAMPLE.supervisor,
    })),
    rules: pickClientRules(DEFAULT_RULES),
  }
}

/** Supervisors of an institute as the picker lists them. */
export const SAMPLE_SUPERVISORS: Array<SupervisorOption> = [
  SAMPLE.supervisor,
  "Dr. Imran Ullah",
  "Dr. Saima Gul",
].map((name, i) => ({
  userId: `sample-${i}`,
  name,
  designation: "Assistant Professor",
  interests: ["low back pain", "sports"],
  placesLeft: 3,
  full: false,
}))
