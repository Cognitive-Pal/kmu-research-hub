import { Avatar } from "./Avatar"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type PersonProps = {
  name: string
  sub?: ReactNode
  size?: "sm" | "lg"
  className?: string
}

export function Person({ name, sub, size, className }: PersonProps) {
  return (
    <div className={cx("rh-person", className)}>
      <Avatar name={name} size={size} />
      <div className="rh-person__txt">
        <span className="rh-person__name">{name}</span>
        {sub ? <span className="rh-person__sub">{sub}</span> : null}
      </div>
    </div>
  )
}
