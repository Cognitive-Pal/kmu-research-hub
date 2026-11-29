import { Fragment } from "react"
import { Icon } from "./Icon"
import { cx } from "./cx"

export type StepsProps = {
  items: Array<string>
  current: number
  labels?: "all" | "current"
  className?: string
}

export function Steps({
  items,
  current,
  labels = "all",
  className,
}: StepsProps) {
  return (
    <div className={cx("rh-steps", className)} role="list">
      {items.map((label, i) => {
        const state =
          i < current ? "done" : i === current ? "current" : "upcoming"
        return (
          <Fragment key={i}>
            {i > 0 ? <span className="rh-steps__line" /> : null}
            <span
              className="rh-steps__item"
              role="listitem"
              data-state={state}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="rh-steps__num">
                {state === "done" ? <Icon name="check" /> : i + 1}
              </span>
              {labels === "current" && state !== "current" ? null : label}
            </span>
          </Fragment>
        )
      })}
    </div>
  )
}
