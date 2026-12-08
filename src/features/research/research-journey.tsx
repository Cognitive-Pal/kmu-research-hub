import { JourneyTrack, SAMPLE, SkelText } from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import type { ResearchView } from "./research.queries"

type Step = "done" | "current" | "upcoming"

/** Idea submitted, supervisor accepted, title approved, then synopsis approval (Phase 2). */
export function ResearchJourney({ view }: { view: ResearchView }) {
  const r = view.research
  const sent = r.stage !== "draft"
  const accepted = Boolean(r.acceptedAt) && r.stage !== "draft"
  const approved = Boolean(r.approvedAt)
  const state = (done: boolean, current: boolean): Step =>
    done ? "done" : current ? "current" : "upcoming"
  return (
    <JourneyTrack
      steps={[
        {
          label: "Idea submitted",
          meta: sent ? formatListDate(r.createdAt) : "Not sent yet",
          state: state(sent, !sent),
        },
        {
          label: "Supervisor accepted",
          meta: accepted
            ? `${view.supervisorName ?? ""} · ${formatListDate(r.acceptedAt!)}`
            : view.pending
              ? `Waiting for ${view.pending.supervisorName}`
              : undefined,
          state: state(accepted, sent && !accepted),
        },
        {
          label: "Title approved",
          meta: approved ? formatListDate(r.approvedAt!) : undefined,
          state: state(approved, accepted && !approved),
        },
        { label: "Synopsis approval", meta: "Opens in Phase 2" },
      ].map((s) => ({ ...s, state: s.state ?? "later" }))}
    />
  )
}

/** The journey while it loads: the same steps, dates still to come. */
export function ResearchJourneySkeleton() {
  const step = (label: string, sample: string) => ({
    label,
    meta: <SkelText>{sample}</SkelText>,
    state: "upcoming" as const,
  })
  return (
    <JourneyTrack
      steps={[
        step("Idea submitted", SAMPLE.date),
        step("Supervisor accepted", `${SAMPLE.supervisor} · ${SAMPLE.date}`),
        step("Title approved", SAMPLE.date),
        {
          label: "Synopsis approval",
          meta: "Opens in Phase 2",
          state: "later",
        },
      ]}
    />
  )
}
