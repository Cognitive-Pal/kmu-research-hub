import { createFileRoute } from "@tanstack/react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { LoadError } from "@/components/app/route-states"
import { peopleQuery } from "@/domain/directory"
import { LibraryHeader } from "@/features/library/library-header"
import { PeopleSearch } from "@/features/people/people-search"
import { PeopleSkeleton } from "@/features/people/people-skeleton"
import { peopleSearchQuery } from "@/features/people/people.queries"
import type { PeopleSearchState } from "@/features/people/people.queries"

/**
 * Public people directory. Like the library, all state lives in the URL: the server renders
 * the first page with data, and the browser keeps old results on screen while new ones load.
 */
export const Route = createFileRoute("/people")({
  validateSearch: (raw): PeopleSearchState => {
    const r = peopleQuery.safeParse(raw)
    if (!r.success) return {}
    // The default tab stays out of the URL.
    return {
      ...r.data,
      tab: r.data.tab === "students" ? undefined : r.data.tab,
    }
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const query = peopleSearchQuery(deps)
    if (import.meta.env.SSR) await context.queryClient.ensureQueryData(query)
    else void context.queryClient.prefetchQuery(query)
  },
  head: () => ({
    meta: [
      { title: "People · Research Hub" },
      {
        name: "description",
        content:
          "Find students and supervisors of Khyber Medical University institutes by research interest and skill.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: People,
})

function People() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data, isPlaceholderData, isError, refetch } = useQuery({
    ...peopleSearchQuery(search),
    placeholderData: keepPreviousData,
  })
  return (
    <div className="pub">
      <LibraryHeader />
      <main>
        {data ? (
          <PeopleSearch
            search={search}
            result={data}
            busy={isPlaceholderData}
            failed={isError}
            onRetry={() => void refetch()}
            onChange={(next) => void navigate({ search: next })}
          />
        ) : isError ? (
          <LoadError
            what="The people directory"
            onRetry={() => void refetch()}
          />
        ) : (
          <PeopleSkeleton search={search} />
        )}
      </main>
    </div>
  )
}
