import { useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import {
  Button,
  Dialog,
  EmptyState,
  FacetGroup,
  Icon,
  Notice,
  Pagination,
  SearchBar,
  SkelText,
  Tabs,
} from "@/components/rh"
import { FilterPane } from "@/components/app/filter-pane"
import { PEOPLE_PAGE_SIZE } from "@/domain/directory"
import { pageList } from "@/domain/library"
import { tagSearchQuery } from "@/features/tags/tags.queries"
import { PeopleHero } from "./people-hero"
import { MessageDialog } from "./message-dialog"
import { PersonCard } from "./person-card"
import type { PersonCard as Card, PeopleTab } from "@/domain/directory"
import type { TagKind } from "@/domain/tags"
import type { PeopleResult, PeopleSearchState } from "./people.queries"

type FilterKey = "interest" | "skill" | "institute"

const FILTERS: Array<{ key: FilterKey; title: string; empty: string }> = [
  {
    key: "interest",
    title: "Research interests",
    empty: "Search the catalogue above.",
  },
  { key: "skill", title: "Skills", empty: "Search the catalogue above." },
  { key: "institute", title: "Institute", empty: "No institutes yet." },
]
const TABS: Array<{ id: PeopleTab; label: string }> = [
  { id: "students", label: "Students" },
  { id: "supervisors", label: "Supervisors" },
]
/** Searches the whole tag catalogue, so any interest or skill can be a filter. */
function useFindTags() {
  const qc = useQueryClient()
  return useMemo(() => {
    const find = (kind: TagKind) => async (q: string) =>
      (await qc.fetchQuery(tagSearchQuery(kind, q))).map((t) => ({
        value: t.id,
        label: t.name,
      }))
    return { interest: find("interest"), skill: find("skill") }
  }, [qc])
}

const people = (n: number) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? "person" : "people"}`

/** Name search, tabs, filters and the people found. Every change goes through `onChange`, into the URL. */
export function PeopleSearch({
  search,
  result,
  busy,
  failed,
  onRetry,
  onChange,
}: {
  search: PeopleSearchState
  result: PeopleResult
  /** The people on screen belong to the previous search; the new ones are loading. */
  busy?: boolean
  /** The latest search failed; the people on screen are older. */
  failed?: boolean
  onRetry: () => void
  onChange: (next: PeopleSearchState) => void
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const findTags = useFindTags()
  const [writingTo, setWritingTo] = useState<Card | null>(null)
  const set = (patch: PeopleSearchState) =>
    onChange({ ...search, page: undefined, ...patch })

  function toggle(key: FilterKey, value: string, on: boolean) {
    const now = search[key] ?? []
    const next = on ? [...now, value] : now.filter((v) => v !== value)
    set({ [key]: next.length ? next : undefined })
  }
  const clearFilters = () => onChange({ tab: search.tab, q: search.q })

  const labelOf = (key: FilterKey, value: string) =>
    result.chosenTags.find((t) => t.id === value)?.name ??
    result.facets[key].find((f) => f.value === value)?.label ??
    value
  const chips = FILTERS.flatMap(({ key }) =>
    (search[key] ?? []).map((value) => ({
      key: `${key}:${value}`,
      label: labelOf(key, value),
      remove: () => toggle(key, value, false),
    }))
  )

  const facets = FILTERS.map(({ key, title, empty }) => (
    <FacetGroup
      key={key}
      title={title}
      empty={empty}
      limit={8}
      findMore={key === "institute" ? undefined : findTags[key]}
      options={[
        // A chosen tag stays on the list even when no one on this page holds it.
        ...(search[key] ?? [])
          .filter((v) => !result.facets[key].some((f) => f.value === v))
          .map((value) => ({ value, label: labelOf(key, value), count: 0 })),
        ...result.facets[key],
      ].map((f) => ({
        ...f,
        checked: (search[key] ?? []).includes(f.value),
      }))}
      onChange={(value, on) => toggle(key, value, on)}
    />
  ))

  const { page, total } = result
  const last = Math.max(1, Math.ceil(total / PEOPLE_PAGE_SIZE))
  const from = (page - 1) * PEOPLE_PAGE_SIZE + 1
  const to = Math.min(page * PEOPLE_PAGE_SIZE, total)

  return (
    <>
      <PeopleHero>
        <SearchBar
          key={search.q ?? ""}
          label="Search people by name"
          placeholder="Search by name"
          value={search.q}
          onSearch={(q) => set({ q: q || undefined })}
        />
      </PeopleHero>
      <div className="lib-body">
        <FilterPane
          label="Filter people"
          heading={
            <>
              <span className="rh-overline">Filter people</span>
              {chips.length ? (
                <Button variant="link" size="sm" onClick={clearFilters}>
                  Clear all
                </Button>
              ) : null}
            </>
          }
        >
          {facets}
        </FilterPane>
        <section
          className="lib-results rh-busy"
          aria-busy={busy}
          aria-label="People"
        >
          <Tabs
            items={TABS}
            active={search.tab ?? "students"}
            onChange={(id) => set({ tab: id as PeopleTab })}
          />
          <div className="lib-bar people-bar">
            <p className="lib-bar__count" aria-live="polite">
              <b className="tnum">
                <SkelText>{people(total)}</SkelText>
              </b>
              {search.q ? (
                <>
                  {" "}
                  for <b>“{search.q}”</b>
                </>
              ) : null}
            </p>
            <Button
              className="lib-filter-btn"
              size="sm"
              icon="filter"
              onClick={() => setFiltersOpen(true)}
            >
              Filter{chips.length ? ` (${chips.length})` : ""}
            </Button>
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
              These are the people from before.{" "}
              <button type="button" className="lib-link" onClick={onRetry}>
                Try again
              </button>
            </Notice>
          ) : null}
          {result.people.length ? (
            result.people.map((p) => (
              <PersonCard
                key={p.id}
                person={p}
                onMessage={() => setWritingTo(p)}
              />
            ))
          ) : (
            <EmptyState
              icon="users"
              title={
                chips.length || search.q
                  ? "No one matches these filters."
                  : "No one is listed here yet."
              }
              action={
                chips.length || search.q ? (
                  <Button onClick={() => onChange({ tab: search.tab })}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          )}
          {last > 1 && result.people.length ? (
            <Pagination
              className="people-pager"
              summary={`Showing ${from} to ${to} of ${people(total)}`}
              pages={pageList(page, last)}
              current={page}
              onPage={(p) => onChange({ ...search, page: p })}
            />
          ) : null}
          <TagSources />
        </section>
      </div>
      <Dialog
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filter people"
        actions={
          <>
            <Button variant="quiet" onClick={clearFilters}>
              Clear all
            </Button>
            <Button variant="primary" onClick={() => setFiltersOpen(false)}>
              Show {people(total)}
            </Button>
          </>
        }
      >
        <div className="lib-sheet">{facets}</div>
      </Dialog>
      {writingTo ? (
        <MessageDialog person={writingTo} onClose={() => setWritingTo(null)} />
      ) : null}
    </>
  )
}

/** The credit ESCO's licence asks for, and where interests come from. */
function TagSources() {
  return (
    <p className="people-sources">
      Skills from{" "}
      <a href="https://esco.ec.europa.eu/" rel="noreferrer">
        ESCO
      </a>
      , the European Skills, Competences, Qualifications and Occupations
      classification (European Commission, CC BY 4.0). Interests from{" "}
      <a href="https://www.nlm.nih.gov/mesh/" rel="noreferrer">
        MeSH
      </a>{" "}
      (U.S. National Library of Medicine).
    </p>
  )
}
