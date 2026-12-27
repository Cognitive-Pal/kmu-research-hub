import { Link } from "@tanstack/react-router"
import { Wordmark } from "./Wordmark"
import type { ReactNode } from "react"
import type { LinkOptions } from "@tanstack/react-router"

export type PublicHeaderProps = {
  links: Array<{ label: string; link: LinkOptions }>
  home?: LinkOptions
  /** Right side, e.g. Register and Sign in buttons. */
  actions?: ReactNode
}

export function PublicHeader({ links, home, actions }: PublicHeaderProps) {
  return (
    <header className="rh-pubhead">
      <Wordmark bic link={home} />
      <nav className="rh-pubhead__nav">
        {links.map((l) => (
          <Link
            key={l.label}
            {...l.link}
            activeProps={{ "aria-current": "page" }}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <div style={{ display: "flex", gap: 8 }}>{actions}</div>
    </header>
  )
}
