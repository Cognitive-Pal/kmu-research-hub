import { cx } from "./cx"
import type { ReactNode } from "react"

export type ActionBarProps = { children: ReactNode; className?: string }

export function ActionBar({ children, className }: ActionBarProps) {
  return <div className={cx("rh-actionbar", className)}>{children}</div>
}
