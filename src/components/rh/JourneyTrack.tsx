import { Icon } from "./Icon"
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

export function JourneyTrack({
  steps,
  direction = "column",
  className,
}: JourneyTrackProps) {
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
