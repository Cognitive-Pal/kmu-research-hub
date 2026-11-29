import { Fragment } from "react"
import { Link } from "@tanstack/react-router"
import { Button } from "./Button"
import { Icon } from "./Icon"
import { Person } from "./Person"
import { Wordmark } from "./Wordmark"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "./icon-paths"

export type NavItem = {
  label: string
  icon: IconName
  count?: number
  link: LinkOptions
}

export type AppShellProps = {
  nav: Array<{ label?: string; items: Array<NavItem> }>
  user: { name: string; role: string }
  onSignOut?: () => void
  crumbs?: Array<string>
  topRight?: ReactNode
  children?: ReactNode
}

/** Signed-in layout: sidebar navigation (the current route is highlighted), breadcrumbs, content. */
export function AppShell({
  nav,
  user,
  onSignOut,
  crumbs,
  topRight,
  children,
}: AppShellProps) {
  return (
    <div className="rh rh-shell">
      <aside className="rh-side">
        <div className="rh-side__brand">
          <Wordmark />
        </div>
        {nav.map((section, si) => (
          <div key={si}>
            {section.label ? (
              <p className="rh-overline rh-side__label">{section.label}</p>
            ) : null}
            <nav className="rh-nav">
              {section.items.map((it) => (
                <Link
                  key={it.label}
                  {...it.link}
                  className="rh-nav__item"
                  activeProps={{ "aria-current": "page" }}
                >
                  {({ isActive }) => (
                    <>
                      <Icon name={it.icon} />
                      {it.label}
                      {it.count ? (
                        <span
                          className={cx(
                            "rh-count",
                            isActive && "rh-count--strong"
                          )}
                        >
                          {it.count}
                        </span>
                      ) : null}
                    </>
                  )}
                </Link>
              ))}
            </nav>
          </div>
        ))}
        <div className="rh-side__foot">
          <Person name={user.name} sub={user.role} />
          <Button
            variant="quiet"
            size="sm"
            icon="logout"
            iconOnly
            onClick={onSignOut}
          >
            Sign out
          </Button>
        </div>
      </aside>
      <div className="rh-main">
        {crumbs ? (
          <div className="rh-topbar">
            <div className="rh-crumbs">
              {crumbs.map((c, i) =>
                i === crumbs.length - 1 ? (
                  <b key={i}>{c}</b>
                ) : (
                  <Fragment key={i}>
                    <span>{c}</span>
                    <Icon name="chevron-right" />
                  </Fragment>
                )
              )}
            </div>
            {topRight}
          </div>
        ) : null}
        <main className="rh-content">{children}</main>
      </div>
    </div>
  )
}
