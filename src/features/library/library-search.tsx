import { useState } from "react"
import {
  Button,
  Dialog,
  EmptyState,
  FacetGroup,
  Icon,
  Notice,
  Pagination,
  Select,
  SkelText,
} from "@/components/rh"
import { LoadError } from "@/components/app/route-states"
import { PAGE_SIZE, pageList } from "@/domain/library"
import { LibraryHero } from "./library-hero"
import { LibrarySearchBox } from "./library-search-box"
import { MoreResults } from "./more-results"
import { ColumnMenu } from "./column-menu"
import { ResultsTable } from "./results-table"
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
const FACETS: Array<{ key: ListKey; title: string; empty: string }> = [
  { key: "program", title: "Program", empty: "No programs yet." },
  { key: "year", title: "Year", empty: "No years yet." },
  { key: "supervisor", title: "Supervisor", empty: "No supervisors yet." },
  { key: "institute", title: "Institute", empty: "No institutes yet." },
]
const count = (n: number) => n.toLocaleString("en-US")

/**
 * The library as a sheet: each column heading sorts and filters its own column. Phones show the
 * rows as a list, with the same filters in a sheet. Every change goes through `onChange`, into the URL.
 */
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

  const pdfFilter = {
    options: [
      {
        value: "pdf",
        label: "Has thesis PDF",
        count: result.facets.hasPdf,
        checked: !!search.hasPdf,
      },
    ],
    onChange: (_: string, on: boolean) => set({ hasPdf: on || undefined }),
  }
  const facets = (
    <>
      {FACETS.map(({ key, title, empty }) => (
        <FacetGroup
          key={key}
          title={title}
          empty={empty}
          limit={key === "year" ? 8 : 5}
          options={result.facets[key].map((f) => ({
            ...f,
            checked: (search[key] ?? []).includes(f.value),
          }))}
          onChange={(value, on) => toggle(key, value, on)}
        />
      ))}
      <FacetGroup title="Availability" {...pdfFilter} />
    </>
  )

  const Heading = search.q ? "h1" : "h2"
  const page = result.page
  const last = Math.max(1, Math.ceil(result.total / PAGE_SIZE))
  const from = result.total ? (page - 1) * PAGE_SIZE + 1 : 0
  const to = Math.min(page * PAGE_SIZE, result.total)
  const sort = search.sort ?? (search.q ? "relevance" : "newest")
  const highlight = result.didYouMean ? undefined : search.q
  const programs = new Map(result.facets.program.map((f) => [f.value, f.label]))

  const filterMenu = (key: ListKey, sorts?: Array<LibrarySort>) => {
    const { title, empty } = FACETS.find((f) => f.key === key)!
    return (
      <ColumnMenu
        title={title}
        className={`lt-c-${key}`}
        sorts={SORTS.filter((o) => sorts?.includes(o.value))}
        sort={sort}
        onSort={(v) => set({ sort: v })}
        chosen={search[key]?.length}
        onClear={() => set({ [key]: undefined })}
        filter={{
          empty,
          options: result.facets[key].map((f) => ({
            ...f,
            checked: (search[key] ?? []).includes(f.value),
          })),
          onChange: (value, on) => toggle(key, value, on),
        }}
      />
    )
  }
  const head = (
    <tr>
      <th className="lt-n" scope="col">
        <span className="rh-sr">Row</span>
      </th>
      <ColumnMenu
        title="Title"
        className="lt-c-title"
        sorts={SORTS.filter(
          (o) => o.value === "title" || (o.value === "relevance" && search.q)
        )}
        sort={sort}
        onSort={(v) => set({ sort: v })}
      />
      <th className="lt-c-students" scope="col">
        Students
      </th>
      {filterMenu("supervisor")}
      {filterMenu("program")}
      {filterMenu("institute")}
      {filterMenu("year", ["newest", "oldest"])}
      <th className="lt-c-record" scope="col">
        Research ID
      </th>
      <ColumnMenu
        title="PDF"
        className="lt-c-pdf"
        chosen={search.hasPdf ? 1 : 0}
        onClear={() => set({ hasPdf: undefined })}
        filter={pdfFilter}
      />
    </tr>
  )

  return (
    <>
      {/* Someone who searched came for the results, so those come first. */}
      {search.q ? null : <LibraryHero />}
      <div className="lt-page" id="library">
        <div className="lt-head">
          <Heading>Research library</Heading>
          <LibrarySearchBox
            key={search.q ?? ""}
            value={search.q}
            onSearch={(q) => set({ q: q || undefined, sort: undefined })}
          />
        </div>
        <section
          className="lt-results rh-busy"
          aria-busy={busy}
          aria-label="Results"
        >
          <div className="lt-tools">
            <div className="lib-bar">
              <p className="lib-bar__count" aria-live="polite">
                <b className="tnum">
                  <SkelText>{count(result.total)}</SkelText>
                </b>{" "}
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
          </div>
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
          <div className="lt">
            <ResultsTable
              head={head}
              results={result.results}
              programs={programs}
              start={from}
              highlight={highlight}
              empty={
                <EmptyState
                  icon="search"
                  title="No theses match"
                  body="Try fewer words or remove a filter."
                  action={
                    result.popular.length ? (
                      <p className="lt-popular">
                        Popular:
                        {result.popular.map((k) => (
                          <button
                            key={k}
                            type="button"
                            className="lib-link"
                            onClick={() => onChange({ q: k })}
                          >
                            {k}
                          </button>
                        ))}
                      </p>
                    ) : undefined
                  }
                />
              }
            />
            {last > 1 ? (
              <>
                <MoreResults
                  key={JSON.stringify({ ...search, page })}
                  search={search}
                  page={page}
                  total={result.total}
                  programs={programs}
                  highlight={highlight}
                />
                <Pagination
                  className="lib-pager"
                  summary={`Showing ${from} to ${to} of ${count(result.total)}`}
                  pages={pageList(page, last)}
                  current={page}
                  onPage={(p) => onChange({ ...search, page: p })}
                />
              </>
            ) : null}
          </div>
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

/** Shown when the library's first results fail to load. */
export function LibraryError({ onRetry }: { onRetry: () => void }) {
  return <LoadError what="The library" onRetry={onRetry} />
}
