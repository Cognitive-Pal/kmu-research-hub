import { Link } from "@tanstack/react-router"
import { Icon } from "./Icon"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "./icon-paths"

export type BottomNavProps = {
  items: Array<{ label: string; icon: IconName; link: LinkOptions }>
}

/** Phone navigation; the current route is highlighted. */
export function BottomNav({ items }: BottomNavProps) {
  return (
    <nav className="rh-bnav" aria-label="Main">
      {items.map((it) => (
        <Link
          key={it.label}
          {...it.link}
          className="rh-bnav__item"
          activeProps={{ "aria-current": "page" }}
        >
          <Icon name={it.icon} />
          {it.label}
        </Link>
      ))}
    </nav>
  )
}
