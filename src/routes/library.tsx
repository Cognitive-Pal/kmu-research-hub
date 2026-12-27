import { createFileRoute } from "@tanstack/react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { libraryQuery } from "@/domain/library"
import { LibraryHeader } from "@/features/library/library-header"
import { LibraryBand } from "@/features/library/library-hero"
import { LibraryError, LibrarySearch } from "@/features/library/library-search"
import { LibrarySkeleton } from "@/features/library/library-skeleton"
import { librarySearchQuery } from "@/features/library/library.queries"
import type { LibrarySearchState } from "@/features/library/library-search"

/**
 * Public library. All state lives in the URL, so results can be shared and Back works.
 * The server renders the first page with data; in the browser a new search keeps the
 * old results on screen, dimmed, until the new ones arrive.
 */
export const Route = createFileRoute("/library")({
  validateSearch: (raw): LibrarySearchState => {
    const r = libraryQuery.safeParse(raw)
    return r.success ? r.data : {}
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const query = librarySearchQuery(deps)
    if (import.meta.env.SSR) await context.queryClient.ensureQueryData(query)
    else void context.queryClient.prefetchQuery(query)
  },
  head: () => ({
    meta: [
      { title: "Research Hub · Khyber Medical University" },
      {
        name: "description",
        content:
          "Search the theses of Khyber Medical University institutes by title, keyword or abstract.",
      },
    ],
  }),
  component: Library,
})

function Library() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data, isPlaceholderData, isError, refetch } = useQuery({
    ...librarySearchQuery(search),
    placeholderData: keepPreviousData,
  })
  return (
    <div className="pub">
      <LibraryBand />
      <LibraryHeader bare />
      <main>
        {data ? (
          <LibrarySearch
            search={search}
            result={data}
            busy={isPlaceholderData}
            failed={isError}
            onRetry={() => void refetch()}
            onChange={(next) => void navigate({ search: next })}
          />
        ) : isError ? (
          <LibraryError onRetry={() => void refetch()} />
        ) : (
          <LibrarySkeleton search={search} />
        )}
      </main>
    </div>
  )
}
