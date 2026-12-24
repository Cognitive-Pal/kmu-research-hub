import { Autocomplete } from "@base-ui/react/autocomplete"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { Button, Icon } from "@/components/rh"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { librarySuggestionsQuery } from "./library.queries"
import { recordLink } from "./record-link"
import type { LibrarySuggestion } from "./library.queries"

const MIN_CHARS = 2

/**
 * The library's search box. While someone types it suggests matching titles;
 * picking one opens that record, and Enter searches the whole library.
 */
export function LibrarySearchBox({
  value: initial,
  placeholder = "Search by title, keyword or supervisor",
  onSearch,
}: {
  value?: string
  placeholder?: string
  onSearch: (query: string) => void
}) {
  const navigate = useNavigate()
  const [value, setValue] = useState(initial ?? "")
  const typed = useDebouncedValue(value.trim(), 200)
  const enabled = typed.length >= MIN_CHARS
  const { data, isFetching, isError } = useQuery({
    ...librarySuggestionsQuery(typed),
    enabled,
    placeholderData: keepPreviousData,
  })
  const items = enabled ? (data ?? []) : []

  const status = !enabled
    ? null
    : isError
      ? "Suggestions are not available right now. Press Enter to search."
      : isFetching && !items.length
        ? "Looking for titles…"
        : !items.length
          ? `No titles start like “${typed}”. Press Enter to search everything.`
          : null

  return (
    <form
      className="rh-search lib-searchbox"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(value.trim())
      }}
    >
      <Autocomplete.Root
        items={items}
        value={value}
        onValueChange={setValue}
        itemToStringValue={(s: LibrarySuggestion) => s.title}
        filter={null}
      >
        <Icon name="search" />
        <Autocomplete.Input
          type="search"
          name="q"
          aria-label="Search research"
          placeholder={placeholder}
        />
        <Button variant="primary" type="submit">
          Search
        </Button>
        <Autocomplete.Portal hidden={!status && !items.length}>
          <Autocomplete.Positioner
            className="rh-select-pos"
            sideOffset={6}
            align="start"
          >
            <Autocomplete.Popup
              className="rh-select-pop lib-suggest"
              aria-busy={isFetching || undefined}
            >
              <Autocomplete.Status>
                {status ? (
                  <p className="lib-suggest__status">{status}</p>
                ) : null}
              </Autocomplete.Status>
              <Autocomplete.List className="rh-select-list">
                {(s: LibrarySuggestion) => (
                  <Autocomplete.Item
                    key={s.id}
                    value={s}
                    className="rh-select-item lib-suggest__item"
                    onClick={() => void navigate(recordLink(s))}
                  >
                    <span className="rh-thesis">{s.title}</span>
                    {s.year ? <span className="tnum">{s.year}</span> : null}
                  </Autocomplete.Item>
                )}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </form>
  )
}
