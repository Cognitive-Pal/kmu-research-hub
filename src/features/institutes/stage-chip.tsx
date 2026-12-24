import { Icon, SkelFill } from "@/components/rh"
import type { IconName } from "@/components/rh/icon-paths"
import type { Stage } from "@/domain/institutes"

export const STAGE_LABEL: Record<Stage, string> = {
  requested: "Request to review",
  setting_up: "Setting up",
  live: "Live",
  suspended: "Suspended",
  declined: "Declined",
}
const ICON: Record<Stage, IconName> = {
  requested: "inbox",
  setting_up: "clock",
  live: "check",
  suspended: "lock",
  declined: "x",
}

/** An institute's stage; it shimmers in a skeleton, as a status badge does. */
export function StageChip({ stage }: { stage: Stage }) {
  return (
    <SkelFill>
      <span className={`stage stage--${stage}`}>
        <Icon name={ICON[stage]} />
        {STAGE_LABEL[stage]}
      </span>
    </SkelFill>
  )
}
