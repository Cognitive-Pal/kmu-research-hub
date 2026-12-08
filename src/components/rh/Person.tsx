import { Avatar } from "./Avatar"
import { SkelFill, SkelText } from "./Skeleton"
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

/** A person while loading: sample name and line keep the real sizes. */
export function PersonSkeleton({
  name,
  sub,
  size,
  className,
}: PersonProps & { name: string; sub?: string }) {
  return (
    <div className={cx("rh-person", className)}>
      <SkelFill>
        <Avatar name={name} size={size} />
      </SkelFill>
      <div className="rh-person__txt">
        <span className="rh-person__name">
          <SkelText>{name}</SkelText>
        </span>
        {sub ? (
          <span className="rh-person__sub">
            <SkelText>{sub}</SkelText>
          </span>
        ) : null}
      </div>
    </div>
  )
}
