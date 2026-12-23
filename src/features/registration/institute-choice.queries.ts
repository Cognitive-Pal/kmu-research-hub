import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import {
  findInstitutesFn,
  instituteChoiceFn,
} from "./institute-choice.functions"

export const instituteChoiceKeys = {
  search: (q: string) => ["institutes", "open", "search", q] as const,
  choice: (id: string) => ["institutes", "open", "choice", id] as const,
}

export const instituteSearchQuery = (q: string) =>
  queryOptions({
    queryKey: instituteChoiceKeys.search(q),
    queryFn: () => findInstitutesFn({ data: { q } }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })

/** The chosen institute with its programs; disabled for none or "other". */
export const instituteChoiceQuery = (id: string) =>
  queryOptions({
    queryKey: instituteChoiceKeys.choice(id),
    queryFn: () => instituteChoiceFn({ data: { id } }),
    enabled: Boolean(id) && id !== "other",
    staleTime: 5 * 60_000,
  })

export type InstituteChoice = NonNullable<
  Awaited<ReturnType<typeof instituteChoiceFn>>
>
export type FoundInstitute = Awaited<
  ReturnType<typeof findInstitutesFn>
>["institutes"][number]
