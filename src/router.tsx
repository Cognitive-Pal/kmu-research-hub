import "@/domain/zod-messages"
import { QueryClient } from "@tanstack/react-query"
import { createRouter } from "@tanstack/react-router"
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query"
import {
  RouteError,
  RouteNotFound,
  RoutePending,
} from "@/components/app/route-states"
import { routeTree } from "./routeTree.gen"

/** Called once per SSR request and once in the browser: never share a QueryClient across users. */
export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  })
  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    scrollRestoration: true,
    // Signed-in pages scroll inside the shell, not the window (see AppShell).
    scrollToTopSelectors: [".rh-scroll"],
    defaultPendingComponent: RoutePending,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteNotFound,
    // Show the skeleton only when loading is slow, and keep it long enough not to flash.
    defaultPendingMs: 300,
    defaultPendingMinMs: 300,
    // Cross-fade between pages; changes within one page (filters, tabs) stay instant.
    defaultViewTransition: {
      types: ({ pathChanged }) => (pathChanged ? ["page"] : false),
    },
  })
  setupRouterSsrQueryIntegration({ router, queryClient })
  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
  interface StaticDataRouteOption {
    /** Breadcrumbs in the signed-in top bar; the last one is the current page. */
    crumbs?: Array<string>
    /** "narrow" centres a single reading column (forms, home, invitations); default fits tables. */
    width?: "narrow"
  }
}
