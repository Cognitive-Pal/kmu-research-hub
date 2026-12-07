import { useEffect, useRef, useState } from "react"
import {
  Button,
  Dialog,
  EmptyState,
  FacetGroup,
  Icon,
  Notice,
  Pagination,
  Select,
  Skeleton,
} from "@/components/rh"
import { PAGE_SIZE, pageList } from "@/domain/library"
import { LibrarySearchBox } from "./library-search-box"
import { MoreResults } from "./more-results"
import { ResultCard } from "./result-card"
import type { LibrarySort } from "@/domain/library"
import type { LibraryResult } from "./library.queries"

/** The library's URL state after validation. */
export type LibrarySearchState = {
  q?: string
  program?: Array<string>
  year?: Array<string>
  supervisor?: Array<string>
  institute?: Array<string>
  hasPdf?: boolean
  sort?: LibrarySort
  page?: number
}
type ListKey = "program" | "year" | "supervisor" | "institute"

const SORTS: Array<{ value: LibrarySort; label: string }> = [
  { value: "relevance", label: "Most relevant" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "title", label: "Title A to Z" },
]
const FACETS: Array<{ key: ListKey; title: string }> = [
  { key: "program", title: "Program" },
  { key: "year", title: "Year" },
  { key: "supervisor", title: "Supervisor" },
  { key: "institute", title: "Institute" },
]
const count = (n: number) => n.toLocaleString("en-US")

/** Hero with search, facets and the result list. Every change goes through `onChange`, into the URL. */
export function LibrarySearch({
  search,
  result,
  busy,
  failed,
  onRetry,
  onChange,
}: {
  search: LibrarySearchState
  result: LibraryResult
  /** The results on screen belong to the previous search; the new ones are loading. */
  busy?: boolean
  /** The latest search failed; the results on screen are older. */
  failed?: boolean
  onRetry?: () => void
  onChange: (next: LibrarySearchState) => void
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  // On wide screens only the result list scrolls: bring it back to the top for each new search.
  const resultsRef = useRef<HTMLElement>(null)
  const searchKey = JSON.stringify(search)
  useEffect(() => {
    resultsRef.current?.scrollTo({ top: 0 })
  }, [searchKey])
  const set = (patch: Partial<LibrarySearchState>) =>
    onChange({ ...search, page: undefined, ...patch })

  function toggle(key: ListKey, value: string, on: boolean) {
    const now = search[key] ?? []
    const next = on ? [...now, value] : now.filter((v) => v !== value)
    set({ [key]: next.length ? next : undefined })
  }

  const chips = [
    ...FACETS.flatMap(({ key }) =>
      (search[key] ?? []).map((value) => ({
        key: `${key}:${value}`,
        label:
          result.facets[key].find((f) => f.value === value)?.label ?? value,
        remove: () => toggle(key, value, false),
      }))
    ),
    ...(search.hasPdf
      ? [
          {
            key: "hasPdf",
            label: "Has thesis PDF",
            remove: () => set({ hasPdf: undefined }),
          },
        ]
      : []),
  ]
  const clearFilters = () =>
    onChange({ q: search.q, sort: search.sort, page: undefined })

  const facets = (
    <>
      {FACETS.map(({ key, title }) =>
        result.facets[key].length ? (
          <FacetGroup
            key={key}
            title={title}
            limit={key === "year" ? 8 : 5}
            options={result.facets[key].map((f) => ({
              label: f.label,
              count: f.count,
              checked: (search[key] ?? []).includes(f.value),
            }))}
            onChange={(label, on) => {
              const f = result.facets[key].find((x) => x.label === label)
              if (f) toggle(key, f.value, on)
            }}
          />
        ) : null
      )}
      {result.facets.hasPdf ? (
        <FacetGroup
          title="Availability"
          options={[
            {
              label: "Has thesis PDF",
              count: result.facets.hasPdf,
              checked: !!search.hasPdf,
            },
          ]}
          onChange={(_, on) => set({ hasPdf: on || undefined })}
        />
      ) : null}
    </>
  )

  const page = result.page
  const last = Math.max(1, Math.ceil(result.total / PAGE_SIZE))
  const from = result.total ? (page - 1) * PAGE_SIZE + 1 : 0
  const to = Math.min(page * PAGE_SIZE, result.total)
  const sort = search.sort ?? (search.q ? "relevance" : "newest")
  const highlight = result.didYouMean ? undefined : search.q

  return (
    <>
      <section className="lib-hero">
        <span className="rh-overline">Research library</span>
        <h1>
          Search {count(result.libraryTotal)}{" "}
          {result.libraryTotal === 1 ? "thesis" : "theses"} from KMU institutes
        </h1>
        <p>
          Every approved title and completed thesis at KMU institutes. Check
          what has already been studied before you choose a topic.
        </p>
        <LibrarySearchBox
          key={search.q ?? ""}
          value={search.q}
          onSearch={(q) => set({ q: q || undefined, sort: undefined })}
        />
        {result.popular.length ? (
          <div className="lib-hero__hint">
            Popular:
            {result.popular.map((k, i) => (
              <span key={k}>
                {i ? "· " : ""}
                <button
                  type="button"
                  className="lib-link"
                  onClick={() => set({ q: k, sort: undefined })}
                >
                  {k}
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </section>
      <div className="lib-body">
        <aside className="lib-side" aria-label="Filter results">
          <div className="lib-side__title">
            <span className="rh-overline">Filter results</span>
            {chips.length ? (
              <Button variant="link" size="sm" onClick={clearFilters}>
                Clear all
              </Button>
            ) : null}
          </div>
          {facets}
        </aside>
        <section
          ref={resultsRef}
          className="lib-results rh-busy"
          aria-busy={busy}
          aria-label="Results"
        >
          <div className="lib-bar">
            <p className="lib-bar__count" aria-live="polite">
              <b className="tnum">{count(result.total)}</b>{" "}
              {result.total === 1 ? "result" : "results"}
              {search.q ? (
                <>
                  {" "}
                  for <b>“{search.q}”</b>
                </>
              ) : null}
            </p>
            <div className="lib-bar__tools">
              <Button
                className="lib-filter-btn"
                size="sm"
                icon="filter"
                onClick={() => setFiltersOpen(true)}
              >
                Filter{chips.length ? ` (${chips.length})` : ""}
              </Button>
              <label className="lib-sort">
                <span>Sort by</span>
                <Select
                  aria-label="Sort by"
                  options={SORTS}
                  value={sort}
                  onValueChange={(v) => set({ sort: v as LibrarySort })}
                />
              </label>
            </div>
          </div>
          {chips.length ? (
            <div className="lib-chips">
              {chips.map((c) => (
                <span key={c.key} className="rh-tag">
                  {c.label}
                  <button
                    type="button"
                    aria-label={`Remove filter ${c.label}`}
                    onClick={c.remove}
                  >
                    <Icon name="x" />
                  </button>
                </span>
              ))}
              <Button variant="link" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          ) : null}
          {failed ? (
            <Notice tone="blocked" title="The latest search did not load">
              These are the results from before.{" "}
              <button type="button" className="lib-link" onClick={onRetry}>
                Try again
              </button>
            </Notice>
          ) : null}
          {result.didYouMean ? (
            <Notice tone="info" title={`No exact matches for “${search.q}”`}>
              Showing titles close to it. Did you mean{" "}
              <button
                type="button"
                className="lib-link"
                onClick={() => set({ q: result.didYouMean ?? undefined })}
              >
                {result.didYouMean}
              </button>
              ?
            </Notice>
          ) : null}
          {result.results.length ? (
            <div className="lib-list">
              {result.results.map((r) => (
                <ResultCard key={r.id} item={r} highlight={highlight} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="search"
              title="No theses match"
              body="Try fewer words or remove a filter."
            />
          )}
          {last > 1 ? (
            <MoreResults
              key={JSON.stringify({ ...search, page })}
              search={search}
              page={page}
              total={result.total}
              highlight={highlight}
            />
          ) : null}
          {last > 1 ? (
            <Pagination
              className="lib-pager"
              summary={`Showing ${from} to ${to} of ${count(result.total)}`}
              pages={pageList(page, last)}
              current={page}
              onPage={(p) => onChange({ ...search, page: p })}
            />
          ) : null}
        </section>
      </div>
      <Dialog
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filter results"
        actions={
          <>
            <Button variant="quiet" onClick={clearFilters}>
              Clear all
            </Button>
            <Button variant="primary" onClick={() => setFiltersOpen(false)}>
              Show {count(result.total)}{" "}
              {result.total === 1 ? "result" : "results"}
            </Button>
          </>
        }
      >
        <div className="lib-sheet">{facets}</div>
      </Dialog>
    </>
  )
}

/** The library's outline while its first results load. */
export function LibrarySkeleton() {
  return (
    <div className="lib-skel" aria-busy="true">
      <span className="rh-sr" role="status">
        Loading the library
      </span>
      <section className="lib-hero">
        <Skeleton width={120} height={12} />
        <Skeleton width="min(520px, 90%)" height={30} />
        <Skeleton width="min(640px, 95%)" />
        <Skeleton width="min(760px, 100%)" height={48} />
      </section>
      <div className="lib-body">
        <aside className="lib-side">
          {[0, 1, 2].map((i) => (
            <div key={i} className="lib-skel-group">
              <Skeleton width={90} height={12} />
              <Skeleton width="80%" />
              <Skeleton width="65%" />
              <Skeleton width="72%" />
            </div>
          ))}
        </aside>
        <section className="lib-results">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="lib-skel-card">
              <Skeleton width="85%" height={20} />
              <Skeleton width="50%" />
              <Skeleton width="100%" />
              <Skeleton width="70%" />
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}

/** Shown when the library's first results fail to load. */
export function LibraryError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="route-state" role="alert">
      <EmptyState
        icon="alert"
        title="The library did not load"
        body="Check your connection and try again."
        action={
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </div>
  )
}
