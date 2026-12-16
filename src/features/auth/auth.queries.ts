import { queryOptions } from "@tanstack/react-query"
import { sessionFn, turnstileSiteKeyFn } from "./auth.functions"
import type { QueryClient } from "@tanstack/react-query"

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: () => sessionFn(),
  staleTime: 60_000,
})

/**
 * Fetches the session again, after anything the route guards look at has changed.
 * Not `refetchQueries`: a session that came with the server-rendered page has no query
 * function yet, so that call would fail silently and keep the old session.
 */
export async function refreshSession(queryClient: QueryClient) {
  await queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 })
}

export const turnstileSiteKeyQuery = queryOptions({
  queryKey: ["turnstile-site-key"],
  queryFn: () => turnstileSiteKeyFn(),
  staleTime: Infinity,
})

/**
 * Route loader for pages with the bot check. The server waits for the key; in the browser the page
 * opens at once and the widget, which loads on its own anyway, follows when the key arrives.
 */
export async function loadTurnstileKey(queryClient: QueryClient) {
  if (import.meta.env.SSR)
    await queryClient.ensureQueryData(turnstileSiteKeyQuery)
  else void queryClient.prefetchQuery(turnstileSiteKeyQuery)
}
