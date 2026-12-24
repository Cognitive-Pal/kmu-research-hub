import { Icon } from "./Icon"
import { SkelFill } from "./Skeleton"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { IconName } from "./icon-paths"

export type Status =
  | "draft"
  | "awaiting"
  | "accepted"
  | "revision"
  | "approved"
  | "rejected"
  | "declined"
  | "completed"
  | "pending"
  | "verified"

const STATUS: Record<Status, [label: string, icon: IconName]> = {
  draft: ["Draft", "edit"],
  awaiting: ["Waiting for supervisor", "clock"],
  accepted: ["Supervisor accepted", "check"],
  revision: ["Revision requested", "edit"],
  approved: ["Title approved", "check"],
  rejected: ["Rejected", "x"],
  declined: ["Declined", "x"],
  completed: ["Thesis completed", "book"],
  pending: ["Pending verification", "clock"],
  verified: ["Verified", "shield"],
}

export type StatusBadgeProps = {
  status: Status
  children?: ReactNode
  className?: string
}

/** A status always comes from data, so in a skeleton the badge shimmers at its own size. */
export function StatusBadge({ status, children, className }: StatusBadgeProps) {
  const [label, icon] = STATUS[status]
  return (
    <SkelFill>
      <span className={cx("rh-status", `rh-status--${status}`, className)}>
        <Icon name={icon} />
        {children ?? label}
      </span>
    </SkelFill>
  )
}
