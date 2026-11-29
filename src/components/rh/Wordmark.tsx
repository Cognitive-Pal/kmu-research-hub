import { Link } from "@tanstack/react-router"
import { Mark } from "./Mark"
import { cx } from "./cx"
import type { LinkOptions } from "@tanstack/react-router"

export type WordmarkProps = {
  compact?: boolean
  link?: LinkOptions
  className?: string
}

export function Wordmark({ compact, link, className }: WordmarkProps) {
  const content = (
    <>
      <Mark size={compact ? 24 : 28} />
      {compact ? (
        <span className="rh-wordmark__name">Research Hub</span>
      ) : (
        <span className="rh-wordmark__text">
          <span className="rh-wordmark__name">Research Hub</span>
          <span className="rh-wordmark__org">Khyber Medical University</span>
        </span>
      )}
    </>
  )
  const cls = cx("rh-wordmark", className)
  return link ? (
    <Link {...link} className={cls}>
      {content}
    </Link>
  ) : (
    <span className={cls}>{content}</span>
  )
}
