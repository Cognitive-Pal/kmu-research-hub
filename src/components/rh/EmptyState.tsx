import { Icon } from "./Icon"
import { SkelFill, SkelText } from "./Skeleton"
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

/** "Nothing here" is itself loaded data, so in a skeleton the whole state shimmers. */
export function EmptyState({
  title,
  body,
  icon = "inbox",
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cx("rh-empty", className)}>
      <SkelFill>
        <span className="rh-empty__icon">
          <Icon name={icon} />
        </span>
      </SkelFill>
      <p className="rh-empty__title">
        <SkelText>{title}</SkelText>
      </p>
      {body ? (
        <p className="rh-empty__body">
          <SkelText>{body}</SkelText>
        </p>
      ) : null}
      {action ? <SkelFill>{action}</SkelFill> : null}
    </div>
  )
}
