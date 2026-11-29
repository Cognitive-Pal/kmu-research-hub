import { Icon } from "./Icon"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { Band } from "@/domain/similarity-bands"
import type { IconName } from "./icon-paths"

type Tone = "info" | "success" | Band

const TONE_ICON: Record<Tone, IconName> = {
  info: "info",
  success: "check-circle",
  original: "check-circle",
  review: "alert",
  blocked: "block",
}

export type NoticeProps = {
  tone?: Tone
  title?: ReactNode
  icon?: IconName
  action?: ReactNode
  children?: ReactNode
  className?: string
}

export function Notice({
  tone = "info",
  title,
  icon,
  action,
  children,
  className,
}: NoticeProps) {
  return (
    <div
      className={cx("rh-notice", `rh-notice--${tone}`, className)}
      role={tone === "blocked" ? "alert" : "status"}
    >
      <Icon name={icon ?? TONE_ICON[tone]} />
      <div>
        {title ? <p className="rh-notice__title">{title}</p> : null}
        {children ? <div className="rh-notice__body">{children}</div> : null}
      </div>
      {action ? <div className="rh-notice__action">{action}</div> : <span />}
    </div>
  )
}
