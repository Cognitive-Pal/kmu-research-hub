import { cx } from "./cx"
import type { ReactNode } from "react"

export type PanelProps = {
  title?: string
  action?: ReactNode
  flush?: boolean
  className?: string
  children?: ReactNode
}

export function Panel({
  title,
  action,
  flush,
  className,
  children,
}: PanelProps) {
  return (
    <section className={cx("rh-panel", className)}>
      {title ? (
        <header className="rh-panel__head">
          <h2 className="rh-panel__title">{title}</h2>
          {action}
        </header>
      ) : null}
      {flush ? children : <div className="rh-panel__body">{children}</div>}
    </section>
  )
}
