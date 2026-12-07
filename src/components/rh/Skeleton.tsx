import { cx } from "./cx"
import type { CSSProperties } from "react"

export type SkeletonProps = {
  width?: CSSProperties["width"]
  height?: CSSProperties["height"]
  className?: string
}

/** A shimmering placeholder block while content loads. Hidden from screen readers. */
export function Skeleton({ width, height = 14, className }: SkeletonProps) {
  return (
    <span
      className={cx("rh-skel", className)}
      style={{ width, height }}
      aria-hidden="true"
    />
  )
}

/** A few skeleton lines with a screen-reader "Loading" note, for a panel or list still loading. */
export function SkeletonLines({
  lines = 3,
  label = "Loading",
}: {
  lines?: number
  label?: string
}) {
  return (
    <div className="rh-skel-lines" aria-busy="true">
      <span className="rh-sr" role="status">
        {label}
      </span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? "55%" : "100%"} />
      ))}
    </div>
  )
}
