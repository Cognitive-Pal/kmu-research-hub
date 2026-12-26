import { useMatches, useRouter } from "@tanstack/react-router"
import { Button } from "@/components/rh/Button"
import { EmptyState } from "@/components/rh/EmptyState"
import { Skeleton, SkeletonScope } from "@/components/rh/Skeleton"
import { isAppError } from "@/lib/app-error"
import { Wordmark } from "@/components/rh/Wordmark"
import type { ErrorComponentProps } from "@tanstack/react-router"
import type { ReactNode } from "react"

/**
 * Wraps a page's loading skeleton: usually the real page drawn with sample data. It takes no room of
 * its own, so the skeleton lays out exactly like the page; it cannot be clicked or focused, and
 * screen readers hear "Loading" once.
 */
export function PendingPage({
  children,
  label = "Loading",
}: {
  children: ReactNode
  label?: string
}) {
  return (
    <div className="route-pending" inert aria-busy="true">
      <span className="rh-sr" role="status">
        {label}
      </span>
      <SkeletonScope>{children}</SkeletonScope>
    </div>
  )
}

/** For a layout's own loading state: the skeleton of the page being opened inside it. */
export function PendingOutlet() {
  const router = useRouter()
  const leafId = useMatches({ select: (ms) => ms.at(-1)?.routeId })
  const Leaf = leafId
    ? router.routesById[leafId].options.pendingComponent
    : undefined
  return Leaf ? <Leaf /> : <RoutePending />
}

/** The signed-in frame, still empty: shown for the moment the menu and the page's skeleton download. */
export function AppFrame() {
  return (
    <div className="rh rh-shell" aria-busy="true">
      <span className="rh-sr" role="status">
        Loading
      </span>
      <aside className="rh-side">
        <div className="rh-side__brand">
          <Wordmark />
        </div>
      </aside>
      <div className="rh-main">
        <div className="rh-topbar" />
      </div>
    </div>
  )
}

/** Fallback while a page's data loads: the outline of a heading and a few cards. */
export function RoutePending() {
  return (
    <div className="route-state route-state--pending" aria-busy="true">
      <span className="rh-sr" role="status">
        Loading
      </span>
      <Skeleton width={120} height={12} />
      <Skeleton width="min(420px, 80%)" height={28} />
      <Skeleton width="min(560px, 95%)" />
      <div className="route-state__cards">
        {[0, 1, 2].map((i) => (
          <div key={i} className="route-state__card">
            <Skeleton width="70%" height={18} />
            <Skeleton width="95%" />
            <Skeleton width="45%" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Shown when a page fails to load. Our own errors carry a message fit to show; others do not. */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter()
  const message = isAppError(error)
    ? error.message
    : "Something went wrong on our side. Try again in a moment."
  return (
    <div className="route-state" role="alert">
      <EmptyState
        icon="alert"
        title="This page did not load"
        body={message}
        action={
          <Button
            variant="primary"
            onClick={() => {
              reset()
              void router.invalidate()
            }}
          >
            Try again
          </Button>
        }
      />
    </div>
  )
}

/** Shown for an address that matches no page. */
export function RouteNotFound() {
  return (
    <div className="route-state">
      <EmptyState
        icon="search"
        title="Page not found"
        body="The link may be old or mistyped."
        action={
          <Button variant="primary" link={{ to: "/" }}>
            Go to the home page
          </Button>
        }
      />
    </div>
  )
}

/** In place of a list or panel whose data failed to load, so the rest of the page stays usable. */
export function LoadError({
  what,
  onRetry,
}: {
  /** What did not load, e.g. "The supervisor list". */
  what: string
  onRetry: () => void
}) {
  return (
    <div className="route-state" role="alert">
      <EmptyState
        icon="alert"
        title={`${what} did not load`}
        body="Check your connection and try again."
        action={
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </div>
  )
}
