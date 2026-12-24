import { Icon } from "./Icon"
import { SkelText, useInSkeleton } from "./Skeleton"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type JourneyTrackProps = {
  steps: Array<{
    label: string
    meta?: ReactNode
    state?: "done" | "current" | "upcoming" | "later"
  }>
  direction?: "column" | "row"
  className?: string
}

/** In a skeleton no step shows progress and each meta shimmers; `later` steps are fixed text and stay. */
export function JourneyTrack({
  steps: given,
  direction = "column",
  className,
}: JourneyTrackProps) {
  const skeleton = useInSkeleton()
  const steps = skeleton
    ? given.map((s) =>
        s.state === "later"
          ? s
          : {
              ...s,
              state: "upcoming" as const,
              meta: s.meta ? <SkelText>{s.meta}</SkelText> : undefined,
            }
      )
    : given
  return (
    <ol
      className={cx(
        "rh-journey",
        direction === "row" && "rh-journey--row",
        className
      )}
    >
      {steps.map((s, i) => (
        <li
          className="rh-journey__step"
          key={i}
          data-state={s.state ?? "upcoming"}
          aria-current={s.state === "current" ? "step" : undefined}
        >
          <span className="rh-journey__dot">
            {s.state === "done" ? <Icon name="check" /> : null}
          </span>
          <span className="rh-journey__body">
            <span className="rh-journey__label">{s.label}</span>
            {s.meta ? <span className="rh-journey__meta">{s.meta}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}
