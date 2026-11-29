import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router"
import appCss from "@/styles/app.css?url"
import type { QueryClient } from "@tanstack/react-query"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Research Hub · Khyber Medical University" },
      ],
      links: [{ rel: "stylesheet", href: appCss }],
    }),
    shellComponent: ({ children }) => (
      <html lang="en">
        <head>
          <HeadContent />
        </head>
        <body className="rh">
          {children}
          <Scripts />
        </body>
      </html>
    ),
    component: Outlet,
  }
)
