import { SAMPLE } from "@/components/rh"
import { sampleCheck } from "@/components/app/similarity-report"
import { DEFAULT_RULES } from "@/domain/rules"
import type {
  CaseFile,
  InboxItem,
  RequestDetail,
  SupervisedItem,
} from "./supervision.queries"

const day = new Date(2026, 11, 5)

/** A supervisor's places as skeletons draw them. */
export const SAMPLE_PLACES = {
  used: 1,
  places: 8,
  reminderDays: DEFAULT_RULES.requestReminderDays,
  bands: { warnAt: DEFAULT_RULES.warnAt, blockAt: DEFAULT_RULES.blockAt },
}

const student = {
  id: "sample",
  name: SAMPLE.student,
  email: "student@example.com",
  mobile: null,
  institute: "Institute of Physical Medicine and Rehabilitation",
  program: "Doctor of Physical Therapy",
  programCode: SAMPLE.program,
  semester: 9,
  batch: "2022",
  enrollmentNo: SAMPLE.enrollment,
  registrationNo: null,
  cnic: null,
  cardPhotoUrl: null,
}

/** One student's title with a report, the usual case a supervisor decides on. */
export function sampleCaseFile(): CaseFile {
  return {
    research: {
      id: "sample",
      title: SAMPLE.title,
      keywords: ["low back pain", "nurses", "core stability"],
      abstract: SAMPLE.abstract,
      stage: "accepted",
      researchCode: null,
      revisionNote: null,
      permission: null,
    },
    student,
    team: [SAMPLE.student],
    check: { ...sampleCheck(), checkId: "sample", band: "original", at: day },
    history: [],
  }
}

/** A waiting request from one student who is not confirmed yet. */
export function sampleRequestDetail(): RequestDetail {
  return {
    ...sampleCaseFile(),
    request: {
      id: "sample",
      status: "pending",
      createdAt: day,
      declineReason: null,
    },
    group: {
      size: 1,
      memberNames: [SAMPLE.student],
      names: SAMPLE.student,
      mixNote: null,
    },
    members: [{ ...student, lead: true, confirmedAt: null }],
  }
}

/** Requests as the inbox lists them. */
export const sampleInbox = (): Array<InboxItem> =>
  [0, 1, 2].map((i) => ({
    requestId: `sample-${i}`,
    researchId: `sample-${i}`,
    status: "pending",
    stage: "awaiting_supervisor",
    student: {
      name: SAMPLE.student,
      program: SAMPLE.program,
      semester: 9,
      enrollmentNo: SAMPLE.enrollment,
    },
    title: SAMPLE.title,
    keywords: ["low back pain", "nurses"],
    band: "original",
    score: 31,
    // Recent, so no card is marked as left waiting too long.
    when: new Date(),
    group: {
      size: 1,
      memberNames: [SAMPLE.student],
      names: SAMPLE.student,
      mixNote: null,
    },
  }))

/** Research a supervisor oversees, as their lists show it. */
export const SAMPLE_SUPERVISED: Array<SupervisedItem> = [0, 1, 2].map((i) => ({
  researchId: `sample-${i}`,
  title: SAMPLE.title,
  stage: "title_approved",
  researchCode: SAMPLE.researchId,
  updatedAt: day,
  acceptedAt: day,
  approvedAt: day,
  studentName: SAMPLE.student,
  program: SAMPLE.program,
  semester: 9,
  enrollmentNo: SAMPLE.enrollment,
  band: "original",
  score: 31,
}))
