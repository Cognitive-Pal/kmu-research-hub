import type { ReactNode } from "react"

export type ReviewListProps = {
  title: string
  action?: ReactNode
  /** [label, value, mono?] */
  rows: Array<[string, ReactNode, boolean?]>
}

/** A titled summary block with an optional Edit action. */
export function ReviewList({ title, action, rows }: ReviewListProps) {
  return (
    <div className="review">
      <div className="review__h">
        {title}
        {action}
      </div>
      <dl>
        {rows.map(([label, value, mono]) => (
          <div key={label} className="review__row">
            <dt>{label}</dt>
            <dd className={mono ? "rh-mono" : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
