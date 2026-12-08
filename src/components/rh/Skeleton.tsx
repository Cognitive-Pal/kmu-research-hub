import { cx } from "./cx"
import type { CSSProperties, ReactNode } from "react"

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

/*
 * The shimmer wrappers are <bdi>, a plain inline element no page style targets: page rules such as
 * `.kpi span` would otherwise restyle a placeholder span and change its size.
 */

/**
 * Shimmer shaped like its text: the sample text keeps its exact width and line height but is not shown.
 * Put it inside the real element (a heading, a cell) so the layout matches the loaded page.
 */
export function SkelText({ children }: { children: ReactNode }) {
  return (
    <bdi className="rh-skel-text" aria-hidden="true">
      {children}
    </bdi>
  )
}

/** Shimmer the exact size of its child (a badge, a button), which stays hidden. `block` for a full-width child. */
export function SkelFill({
  children,
  block,
}: {
  children: ReactNode
  block?: boolean
}) {
  return (
    <bdi
      className={cx("rh-skel-fill", block && "rh-skel-fill--block")}
      aria-hidden="true"
    >
      {children}
    </bdi>
  )
}
