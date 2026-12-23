import { useEffect, useState } from "react"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { Checkbox } from "./Checkbox"
import { Icon } from "./Icon"
import { SkelFill, SkelText } from "./Skeleton"
import { cx } from "./cx"

export type FacetOption = {
  value: string
  label: string
  /** How many results it would give; unknown for an option found by searching. */
  count?: number
  checked?: boolean
}

export type FacetGroupProps = {
  title: string
  /** Every option there is, with counts for the current results: the group never depends on the data. */
  options: Array<FacetOption>
  open?: boolean
  limit?: number
  onChange?: (value: string, checked: boolean) => void
  /** Said when there are no options at all. */
  empty?: string
  /** Finds options beyond `options`, such as tags in the whole catalogue. */
  findMore?: (text: string) => Promise<Array<{ value: string; label: string }>>
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/**
 * A filter group: chosen options first, then the rest in the given order. An option that would
 * give no results is greyed out until chosen. A long group, or one with `findMore`, has a search.
 */
export function FacetGroup({
  title,
  options,
  open: startOpen = true,
  limit = 5,
  onChange,
  empty = "Nothing to filter by yet.",
  findMore,
}: FacetGroupProps) {
  const [open, setOpen] = useState(startOpen)
  const [all, setAll] = useState(false)
  const [text, setText] = useState("")
  const found = useFound(findMore, text)
  const searchable = Boolean(findMore) || options.length > limit * 2

  const known = new Set(options.map((o) => o.value))
  const words = fold(text)
    .split(/[\s,]+/)
    .filter(Boolean)
  const matching = options
    .filter((o) => words.every((w) => fold(o.label).includes(w)))
    .concat(found.filter((o) => !known.has(o.value)))
  const ordered = [
    ...matching.filter((o) => o.checked),
    ...matching.filter((o) => !o.checked),
  ]
  const shown = all || text ? ordered : ordered.slice(0, limit)

  return (
    <div className="rh-facet" data-open={String(open)}>
      <button
        className="rh-facet__head"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {title}
        <Icon name="chevron-down" />
      </button>
      {open ? (
        <div className="rh-facet__list">
          {searchable ? (
            <input
              className="rh-input rh-facet__search"
              type="search"
              aria-label={`Search ${title.toLowerCase()}`}
              placeholder={`Search ${title.toLowerCase()}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          ) : null}
          {shown.map((o) => {
            const none = o.count === 0 && !o.checked
            return (
              <div
                className={cx("rh-facet__opt", none && "rh-facet__opt--none")}
                key={o.value}
              >
                <Checkbox
                  label={o.label}
                  checked={!!o.checked}
                  disabled={none}
                  onChange={(c) => onChange?.(o.value, c)}
                />
                {o.count === undefined ? null : (
                  <span className="rh-facet__count">
                    {o.count.toLocaleString("en-US")}
                  </span>
                )}
              </div>
            )
          })}
          {shown.length === 0 ? (
            <p className="rh-facet__empty">{text ? "No match." : empty}</p>
          ) : null}
          {!text && ordered.length > limit ? (
            <button
              className="rh-facet__more"
              type="button"
              onClick={() => setAll(!all)}
            >
              {all ? "Show fewer" : `Show ${ordered.length - limit} more`}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** Options `findMore` gives for the typed text, after a pause in typing. */
function useFound(
  findMore: FacetGroupProps["findMore"],
  text: string
): Array<FacetOption> {
  const q = useDebouncedValue(text.trim(), 250)
  const [found, setFound] = useState<Array<FacetOption>>([])
  useEffect(() => {
    if (!findMore || q.length < 2) return setFound([])
    let current = true
    findMore(q)
      .then((list) => current && setFound(list))
      .catch(() => current && setFound([]))
    return () => {
      current = false
    }
  }, [findMore, q])
  return found
}
/** A facet while loading: its title and sample options of usual length. */
export function FacetGroupSkeleton({
  title,
  options,
}: {
  title: string
  options: Array<string>
}) {
  return (
    <div className="rh-facet" data-open="true">
      <span className="rh-facet__head">
        {title}
        <Icon name="chevron-down" />
      </span>
      <div className="rh-facet__list">
        {options.map((label) => (
          <div className="rh-facet__opt" key={label}>
            <SkelFill>
              <Checkbox label={label} checked={false} />
            </SkelFill>
            <span className="rh-facet__count">
              <SkelText>12</SkelText>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
