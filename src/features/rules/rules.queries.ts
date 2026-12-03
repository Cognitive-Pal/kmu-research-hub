import { queryOptions } from "@tanstack/react-query"
import { rulesPageFn } from "./rules.functions"

export const rulesKeys = { page: ["rules", "page"] as const }

export const rulesPageQuery = queryOptions({
  queryKey: rulesKeys.page,
  queryFn: () => rulesPageFn(),
})

export type RulesPage = Awaited<ReturnType<typeof rulesPageFn>>
