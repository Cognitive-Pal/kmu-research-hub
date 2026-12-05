import { useState } from "react"
import {
  Button,
  Dialog,
  EmptyState,
  FacetGroup,
  Icon,
  Notice,
  Pagination,
  ResearchCard,
  SearchBar,
  Select,
} from "@/components/rh"
import { PAGE_SIZE, pageList } from "@/domain/library"
import { recordLink } from "./record-link"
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
  onChange,
}: {
  search: LibrarySearchState
  result: LibraryResult
  onChange: (next: LibrarySearchState) => void
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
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
        <SearchBar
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
        <section className="lib-results">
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
                  onChange={(e) => set({ sort: e.target.value as LibrarySort })}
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
                <ResearchCard
                  key={r.id}
                  title={r.title}
                  student={r.students || "Student not recorded"}
                  supervisor={r.supervisor ?? "not recorded"}
                  abstract={r.abstractSnippet || undefined}
                  id={r.researchCode ?? undefined}
                  program={r.program ?? "Program not recorded"}
                  institute={r.institute}
                  year={r.year ?? ""}
                  pdf={r.hasPdf}
                  highlight={result.didYouMean ? undefined : search.q}
                  link={recordLink(r)}
                />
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
