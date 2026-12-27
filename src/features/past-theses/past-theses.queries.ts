import { queryOptions } from "@tanstack/react-query"
import { myPastThesesFn } from "./past-theses.functions"

export const pastThesesQuery = queryOptions({
  queryKey: ["past-theses", "mine"] as const,
  queryFn: () => myPastThesesFn(),
})
export type PastThesis = Awaited<ReturnType<typeof myPastThesesFn>>[number]
