import { useRouter } from "@tanstack/react-router"
import { Button } from "@/components/rh/Button"
import { EmptyState } from "@/components/rh/EmptyState"
import { Skeleton } from "@/components/rh/Skeleton"
import { isAppError } from "@/lib/app-error"
import type { ErrorComponentProps } from "@tanstack/react-router"

/** Shown while a page's data loads: the outline of a heading and a few cards. */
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
