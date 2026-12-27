import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router"
import { useEffect } from "react"
import bodyFont from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2?url"
import appCss from "@/styles/app.css?url"
import { SIDEBAR_SCRIPT } from "@/components/rh/use-sidebar"
import { RouteProgress } from "@/components/app/route-progress"
import type { QueryClient } from "@tanstack/react-query"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Research Hub · Khyber Medical University" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        // The body font starts downloading with the CSS instead of after it.
        {
          rel: "preload",
          href: bodyFont,
          as: "font",
          type: "font/woff2",
          crossOrigin: "anonymous",
        },
      ],
    }),
    shellComponent: ({ children }) => (
      // The script below may add an attribute before React starts.
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
          <HeadContent />
        </head>
        <body className="rh">
          {children}
          <Scripts />
        </body>
      </html>
    ),
    component: Root,
  }
)

/** Marks the page once React has hydrated, so browser tests know forms are live. */
function Root() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true"
  }, [])
  return (
    <>
      <RouteProgress />
      <Outlet />
    </>
  )
}
