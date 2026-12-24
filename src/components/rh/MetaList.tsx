import { Fragment } from "react"
import { SkelText } from "./Skeleton"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type MetaListProps = {
  items: Array<{ label: string; value: ReactNode }>
  stacked?: boolean
  className?: string
}

/** Labels and their values. A plain text value is data, so it shimmers in a skeleton. */
export function MetaList({ items, stacked, className }: MetaListProps) {
  return (
    <dl className={cx("rh-meta", stacked && "rh-meta--stack", className)}>
      {items.map((it, i) => (
        <Fragment key={i}>
          <dt>{it.label}</dt>
          <dd>
            {typeof it.value === "string" || typeof it.value === "number" ? (
              <SkelText>{it.value}</SkelText>
            ) : (
              it.value
            )}
          </dd>
        </Fragment>
      ))}
    </dl>
  )
}
