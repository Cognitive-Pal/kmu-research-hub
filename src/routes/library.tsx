import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { libraryQuery } from "@/domain/library"
import { LibraryHeader } from "@/features/library/library-header"
import { LibrarySearch } from "@/features/library/library-search"
import { librarySearchQuery } from "@/features/library/library.queries"
import type { LibrarySearchState } from "@/features/library/library-search"

/** Public library. All state lives in the URL, so results can be shared and Back works. */
export const Route = createFileRoute("/library")({
  validateSearch: (raw): LibrarySearchState => {
    const r = libraryQuery.safeParse(raw)
    return r.success ? r.data : {}
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(librarySearchQuery(deps)),
  head: () => ({
    meta: [
      { title: "Research library · Research Hub" },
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
  const { data } = useSuspenseQuery(librarySearchQuery(search))
  return (
    <div className="pub">
      <LibraryHeader />
      <main>
        <LibrarySearch
          search={search}
          result={data}
          onChange={(next) => void navigate({ search: next })}
        />
      </main>
    </div>
  )
}
