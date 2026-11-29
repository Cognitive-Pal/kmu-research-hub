import { Fragment } from "react"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type MetaListProps = {
  items: Array<{ label: string; value: ReactNode }>
  stacked?: boolean
  className?: string
}

export function MetaList({ items, stacked, className }: MetaListProps) {
  return (
    <dl className={cx("rh-meta", stacked && "rh-meta--stack", className)}>
      {items.map((it, i) => (
        <Fragment key={i}>
          <dt>{it.label}</dt>
          <dd>{it.value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}
