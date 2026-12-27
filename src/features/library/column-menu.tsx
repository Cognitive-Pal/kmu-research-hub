import { Popover } from "@base-ui/react/popover"
import { FacetOptions, Icon } from "@/components/rh"
import { cx } from "@/components/rh/cx"
import type { FacetGroupProps } from "@/components/rh"
import type { LibrarySort } from "@/domain/library"

/** A column heading of the library table that opens the column's sorting and filter. */
export function ColumnMenu({
  title,
  className,
  sorts = [],
  sort,
  onSort,
  chosen = 0,
  onClear,
  filter,
}: {
  title: string
  className?: string
  sorts?: Array<{ value: LibrarySort; label: string }>
  /** The sort in use, for any column. */
  sort?: LibrarySort
  onSort?: (sort: LibrarySort) => void
  /** How many filter options are chosen. */
  chosen?: number
  onClear?: () => void
  filter?: Pick<FacetGroupProps, "options" | "onChange" | "empty">
}) {
  const sorted = sorts.some((s) => s.value === sort) && sort !== "relevance"
  const down = sort === "newest"
  return (
    <th
      className={className}
      scope="col"
      aria-sort={sorted ? (down ? "descending" : "ascending") : undefined}
    >
      <Popover.Root>
        <Popover.Trigger className={cx("lt-menu", chosen > 0 && "lt-menu--on")}>
          {title}
          {chosen ? <span className="rh-sr">, filtered</span> : null}
          <Icon
            name={chosen ? "filter" : "chevron-down"}
            className={cx(!chosen && sorted && "lt-menu__sorted")}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            className="row-menu-pos"
            align="start"
            sideOffset={4}
          >
            <Popover.Popup className="lt-pop" aria-label={title}>
              {sorts.length ? (
                <div className="lt-sorts">
                  {sorts.map((s) => (
                    <Popover.Close
                      key={s.value}
                      aria-pressed={s.value === sort}
                      onClick={() => onSort?.(s.value)}
                    >
                      {s.label}
                      {s.value === sort ? <Icon name="check" /> : null}
                    </Popover.Close>
                  ))}
                </div>
              ) : null}
              {filter ? (
                <FacetOptions title={title} limit={Infinity} {...filter} />
              ) : null}
              {chosen ? (
                <div className="lt-pop__foot">
                  {chosen} chosen
                  <button type="button" className="lib-link" onClick={onClear}>
                    Clear
                  </button>
                </div>
              ) : null}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </th>
  )
}
