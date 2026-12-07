import { useRouterState } from "@tanstack/react-router"

/** A thin bar along the top of the window while the router loads the next page. */
export function RouteProgress() {
  const loading = useRouterState({ select: (s) => s.status === "pending" })
  return (
    <div className="route-progress" data-loading={loading} aria-hidden="true" />
  )
}
