import { queryOptions } from "@tanstack/react-query"
import { timelineFn } from "./comments.functions"

// Under the research root, so every research, team or supervision change refreshes it.
export const commentKeys = {
  all: ["research", "timeline"] as const,
  timeline: (researchId: string) =>
    ["research", "timeline", researchId] as const,
}

export const timelineQuery = (researchId: string) =>
  queryOptions({
    queryKey: commentKeys.timeline(researchId),
    queryFn: () => timelineFn({ data: { researchId } }),
  })

export type TimelineEntry = Awaited<ReturnType<typeof timelineFn>>[number]
