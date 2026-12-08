import { Icon } from "./Icon"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { IconName } from "./icon-paths"

export type EmptyStateProps = {
  title: ReactNode
  body?: ReactNode
  icon?: IconName
  action?: ReactNode
  className?: string
}

export function EmptyState({
  title,
  body,
  icon = "inbox",
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cx("rh-empty", className)}>
      <span className="rh-empty__icon">
        <Icon name={icon} />
      </span>
      <p className="rh-empty__title">{title}</p>
      {body ? <p className="rh-empty__body">{body}</p> : null}
      {action}
    </div>
  )
}
