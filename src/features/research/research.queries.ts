import { queryOptions } from "@tanstack/react-query"
import {
  myResearchFn,
  newResearchOptionsFn,
  researchViewFn,
} from "./research.functions"

export const researchKeys = {
  all: ["research"] as const,
  mine: ["research", "mine"] as const,
  options: ["research", "new-options"] as const,
  view: (researchId: string) => ["research", "view", researchId] as const,
}

export const myResearchQuery = queryOptions({
  queryKey: researchKeys.mine,
  queryFn: () => myResearchFn(),
})

export const newResearchOptionsQuery = queryOptions({
  queryKey: researchKeys.options,
  queryFn: () => newResearchOptionsFn(),
})

export const researchViewQuery = (researchId: string) =>
  queryOptions({
    queryKey: researchKeys.view(researchId),
    queryFn: () => researchViewFn({ data: { researchId } }),
  })

export type ResearchView = Awaited<ReturnType<typeof researchViewFn>>
export type SupervisorOption = Awaited<
  ReturnType<typeof newResearchOptionsFn>
>["supervisors"][number]
