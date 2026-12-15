import { queryOptions } from "@tanstack/react-query"
import { searchPeopleFn } from "./people.functions"
import type { z } from "zod"
import type { peopleQuery } from "@/domain/directory"

/** The directory's URL state. Without `tab` it shows students. */
export type PeopleSearchState = z.input<typeof peopleQuery>

export const peopleKeys = {
  search: (q: PeopleSearchState) => ["people", "search", q] as const,
}

export const peopleSearchQuery = (q: PeopleSearchState) =>
  queryOptions({
    queryKey: peopleKeys.search(q),
    queryFn: () => searchPeopleFn({ data: q }),
  })

export type PeopleResult = Awaited<ReturnType<typeof searchPeopleFn>>
