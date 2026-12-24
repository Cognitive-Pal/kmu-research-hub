import { createContext, useContext } from "react"
import { cx } from "./cx"
import type { CSSProperties, ReactNode } from "react"

const InSkeleton = createContext(false)

/**
 * Turns the page inside it into its own loading skeleton: draw the real page with sample data,
 * and every SkelText, SkelFill and Person in it shimmers at the size the sample takes.
 * Outside a scope those show the real data as it is, so a page and its skeleton share one layout.
 */
export function SkeletonScope({ children }: { children: ReactNode }) {
  return <InSkeleton value={true}>{children}</InSkeleton>
}

/** True inside a SkeletonScope, for the rare part a skeleton must leave out. */
export const useInSkeleton = () => useContext(InSkeleton)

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
 * Loaded text. In a skeleton it shimmers: the sample text keeps its exact width and line height but
 * is not shown. Put it inside the real element (a heading, a cell) so the layout matches.
 */
export function SkelText({ children }: { children: ReactNode }) {
  if (!useInSkeleton()) return children
  return (
    <bdi className="rh-skel-text" aria-hidden="true">
      {children}
    </bdi>
  )
}

/**
 * A loaded element (a badge, a Research ID). In a skeleton it becomes a shimmer of exactly its size,
 * the element itself hidden. `block` for a full-width child.
 */
export function SkelFill({
  children,
  block,
}: {
  children: ReactNode
  block?: boolean
}) {
  if (!useInSkeleton()) return children
  return (
    <bdi
      className={cx("rh-skel-fill", block && "rh-skel-fill--block")}
      aria-hidden="true"
    >
      {children}
    </bdi>
  )
}
