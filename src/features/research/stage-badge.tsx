import { StatusBadge } from "@/components/rh"
import type { Status } from "@/components/rh"
import type { Stage } from "@/domain/research"

const STATUS_OF: Record<Stage, Status> = {
  draft: "draft",
  awaiting_supervisor: "awaiting",
  accepted: "accepted",
  revision: "revision",
  title_approved: "approved",
  rejected: "rejected",
  withdrawn: "declined",
  completed: "completed",
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <StatusBadge status={STATUS_OF[stage]}>
      {stage === "withdrawn" ? "Withdrawn" : undefined}
    </StatusBadge>
  )
}
