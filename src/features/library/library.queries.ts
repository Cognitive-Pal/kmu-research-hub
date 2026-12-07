import { queryOptions } from "@tanstack/react-query"
import {
  archiveRecordFn,
  researchRecordFn,
  searchLibraryFn,
  suggestLibraryFn,
} from "./library.functions"
import type { LibraryQuery } from "@/domain/library"

export const libraryKeys = {
  all: ["library"] as const,
  search: (q: LibraryQuery) => ["library", "search", q] as const,
  suggest: (q: string) => ["library", "suggest", q] as const,
  research: (code: string) => ["library", "research", code] as const,
  archive: (id: string) => ["library", "archive", id] as const,
}

export const librarySearchQuery = (q: LibraryQuery) =>
  queryOptions({
    queryKey: libraryKeys.search(q),
    queryFn: () => searchLibraryFn({ data: q }),
  })

export const librarySuggestionsQuery = (q: string) =>
  queryOptions({
    queryKey: libraryKeys.suggest(q),
    queryFn: () => suggestLibraryFn({ data: { q } }),
    staleTime: 5 * 60_000,
  })
export type LibrarySuggestion = Awaited<
  ReturnType<typeof suggestLibraryFn>
>[number]

export const researchRecordQuery = (code: string) =>
  queryOptions({
    queryKey: libraryKeys.research(code),
    queryFn: () => researchRecordFn({ data: { code } }),
  })

export const archiveRecordQuery = (id: string) =>
  queryOptions({
    queryKey: libraryKeys.archive(id),
    queryFn: () => archiveRecordFn({ data: { id } }),
  })

export type LibraryResult = Awaited<ReturnType<typeof searchLibraryFn>>
export type LibraryRecord = Awaited<ReturnType<typeof researchRecordFn>>
