import { queryOptions } from "@tanstack/react-query"
import {
  listTagsFn,
  myDirectoryProfileFn,
  searchTagsFn,
} from "./tags.functions"
import type { z } from "zod"
import type { TagKind, tagListInput } from "@/domain/tags"

/** The catalogue page's URL state. Without `kind` it shows interests. */
export type TagListState = z.input<typeof tagListInput>

export const tagKeys = {
  all: ["tags"] as const,
  search: (kind: TagKind, q: string) => ["tags", "search", kind, q] as const,
  mine: ["tags", "mine"] as const,
  admin: (state: TagListState) => ["tags", "admin", state] as const,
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

export const adminTagsQuery = (state: TagListState) =>
  queryOptions({
    queryKey: tagKeys.admin(state),
    queryFn: () => listTagsFn({ data: state }),
  })

export type TagRow = Awaited<ReturnType<typeof listTagsFn>>["rows"][number]

/** A directory profile with nothing picked yet, as a first visit (and a skeleton) has it. */
export const EMPTY_DIRECTORY_PROFILE: MyDirectoryProfile = {
  interests: [],
  skills: [],
  listed: true,
}
