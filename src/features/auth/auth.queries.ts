import { queryOptions } from "@tanstack/react-query"
import { sessionFn, turnstileSiteKeyFn } from "./auth.functions"

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: () => sessionFn(),
  staleTime: 60_000,
})

export const turnstileSiteKeyQuery = queryOptions({
  queryKey: ["turnstile-site-key"],
  queryFn: () => turnstileSiteKeyFn(),
  staleTime: Infinity,
})
