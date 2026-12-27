import { Link } from "@tanstack/react-router"
import { Icon } from "./Icon"
import { Wordmark } from "./Wordmark"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "./Icon"

export type PublicHeaderProps = {
  links: Array<{ label: string; link: LinkOptions; icon?: IconName }>
  home?: LinkOptions
  /** For a page with the BIC band above the header: on burgundy, and without BIC beside the wordmark. */
  bare?: boolean
  /** Right side, e.g. Register and Sign in buttons. */
  actions?: ReactNode
}

export function PublicHeader({
  links,
  home,
  bare,
  actions,
}: PublicHeaderProps) {
  return (
    <header className={cx("rh-pubhead", bare && "rh-pubhead--bare")}>
      <Wordmark bic={!bare} link={home} />
      <nav className="rh-pubhead__nav">
        {links.map((l) => (
          <Link
            key={l.label}
            {...l.link}
            activeProps={{ "aria-current": "page" }}
          >
            {l.icon ? <Icon name={l.icon} size={18} /> : null}
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="rh-pubhead__actions">{actions}</div>
    </header>
  )
}
