import { queryOptions } from "@tanstack/react-query"
import { myDirectoryProfileFn, searchTagsFn } from "./tags.functions"
import type { TagKind } from "@/domain/tags"

export const tagKeys = {
  all: ["tags"] as const,
  search: (kind: TagKind, q: string) => ["tags", "search", kind, q] as const,
  mine: ["tags", "mine"] as const,
}

export const tagSearchQuery = (kind: TagKind, q: string) =>
  queryOptions({
    queryKey: tagKeys.search(kind, q),
    queryFn: () => searchTagsFn({ data: { kind, q } }),
    enabled: q.trim().length >= 2,
    staleTime: 5 * 60_000,
  })

export const myDirectoryProfileQuery = queryOptions({
  queryKey: tagKeys.mine,
  queryFn: () => myDirectoryProfileFn(),
})

export type MyDirectoryProfile = Awaited<
  ReturnType<typeof myDirectoryProfileFn>
>
