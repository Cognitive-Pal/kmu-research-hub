import { useQueries } from "@tanstack/react-query"
import { useState } from "react"
import { Button } from "@/components/rh"
import { PAGE_SIZE } from "@/domain/library"
import { librarySearchQuery } from "./library.queries"
import { ResultsTable } from "./results-table"
import type { LibrarySearchState } from "./library-search"

/**
 * Phones get "Load 20 more" instead of page numbers: the next pages are added under the list.
 * Give it a `key` that changes with the search, so a new search starts again from one page.
 */
export function MoreResults({
  search,
  page,
  total,
  programs,
  highlight,
}: {
  search: LibrarySearchState
  page: number
  total: number
  programs: Map<string, string>
  highlight?: string
}) {
  const [extra, setExtra] = useState(0)
  const pages = useQueries({
    queries: Array.from({ length: extra }, (_, i) =>
      librarySearchQuery({ ...search, page: page + i + 1 })
    ),
  })
  const shown = Math.min((page + extra) * PAGE_SIZE, total)
  const loading = pages.some((p) => p.isPending)
  return (
    <div className="lib-more">
      {pages.length ? (
        <ResultsTable
          results={pages.flatMap((p) => p.data?.results ?? [])}
          programs={programs}
          start={page * PAGE_SIZE + 1}
          highlight={highlight}
        />
      ) : null}
      <p className="lib-more__count">
        Showing {shown.toLocaleString("en-US")} of{" "}
        {total.toLocaleString("en-US")}
      </p>
      {shown < total ? (
        <Button block loading={loading} onClick={() => setExtra((x) => x + 1)}>
          Load {Math.min(PAGE_SIZE, total - shown)} more
        </Button>
      ) : null}
    </div>
  )
}
