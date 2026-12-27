import { Fragment, useEffect, useRef } from "react"
import { Link, useMatches, useRouterState } from "@tanstack/react-router"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "./Button"
import { Icon } from "./Icon"
import { Person } from "./Person"
import { Wordmark } from "./Wordmark"
import { cx } from "./cx"
import { useSidebar } from "./use-sidebar"
import type { ReactNode } from "react"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "./icon-paths"

export type NavItem = {
  label: string
  icon: IconName
  count?: number
  link: LinkOptions
}

export type SignOutState = {
  run: () => void
  pending: boolean
  failed: boolean
}

export type AppShellProps = {
  nav: Array<{ label?: string; items: Array<NavItem> }>
  user: { name: string; role: ReactNode }
  signOut?: SignOutState
  crumbs?: Array<string>
  topRight?: ReactNode
  children?: ReactNode
}

/** Signed-in layout: sidebar navigation (the current route is highlighted), breadcrumbs, content.
 * Without a `crumbs` prop the breadcrumbs come from the deepest route's `staticData.crumbs`. */
export function AppShell({
  nav,
  user,
  signOut,
  crumbs: crumbsProp,
  topRight,
  children,
}: AppShellProps) {
  const routeCrumbs = useMatches({
    select: (ms) => ms.findLast((m) => m.staticData.crumbs)?.staticData.crumbs,
  })
  const crumbs = crumbsProp ?? routeCrumbs
  const sidebar = useSidebar()
  const sections = useRef<HTMLDivElement>(null)
  const path = useRouterState({ select: (st) => st.location.pathname })
  // On a phone the links scroll sideways; keep the current page's link in view.
  useEffect(() => {
    sections.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [path])
  return (
    <div className="rh rh-shell">
      <aside className="rh-side">
        <div className="rh-side__brand">
          <Wordmark />
          <Button
            variant="quiet"
            size="sm"
            icon="sidebar"
            iconOnly
            className="rh-side__toggle"
            aria-expanded={!sidebar.icons}
            title={sidebar.icons ? "Expand sidebar" : "Collapse sidebar"}
            onClick={sidebar.toggle}
          >
            Sidebar
          </Button>
        </div>
        <div ref={sections} className="rh-side__sections">
          {nav.map((section, si) => (
            <div key={si} className="rh-side__section">
              {section.label ? (
                <p className="rh-overline rh-side__label">{section.label}</p>
              ) : null}
              <nav className="rh-nav">
                {section.items.map((it) => (
                  <Link
                    key={it.label}
                    {...it.link}
                    className="rh-nav__item"
                    title={sidebar.icons ? it.label : undefined}
                    activeProps={{ "aria-current": "page" }}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon name={it.icon} />
                        <span className="rh-nav__label">{it.label}</span>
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
        </div>
        <div className="rh-side__foot">
          <Person name={user.name} sub={user.role} />
          <Button
            variant="quiet"
            size="sm"
            icon="logout"
            iconOnly
            title={sidebar.icons ? "Sign out" : undefined}
            loading={signOut?.pending}
            onClick={signOut?.run}
          >
            {signOut?.pending ? "Signing out" : "Sign out"}
          </Button>
          {signOut?.failed ? (
            <p className="rh-side__err" role="alert">
              Could not sign out. Check your connection and try again.
            </p>
          ) : null}
        </div>
      </aside>
      {signOut?.pending ? (
        <div className="rh-signout" role="status" aria-live="polite">
          <span className="rh-btn__spin" aria-hidden="true" />
          Signing out…
        </div>
      ) : null}
      <div className="rh-main">
        {crumbs ? (
          <div className="rh-topbar">
            <nav className="rh-crumbs" aria-label="Breadcrumb">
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
            </nav>
            {topRight}
          </div>
        ) : null}
        {/* On wide screens only this box scrolls: sidebar and top bar stay put. */}
        <ScrollArea
          className="rh-scroll-area"
          viewport={{
            className: "rh-scroll",
            "data-scroll-restoration-id": "app-main",
          }}
        >
          <main className="rh-content">{children}</main>
        </ScrollArea>
      </div>
    </div>
  )
}
