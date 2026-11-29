import { queryOptions } from "@tanstack/react-query"
import { sessionFn } from "./auth.functions"

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: () => sessionFn(),
  staleTime: 60_000,
})
