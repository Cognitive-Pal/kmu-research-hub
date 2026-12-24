import { Icon } from "./Icon"
import { SkelText } from "./Skeleton"
import { cx } from "./cx"

export type PaginationProps = {
  summary: string
  pages: Array<number | "…">
  current: number
  onPage?: (page: number) => void
  className?: string
}

export function Pagination({
  summary,
  pages,
  current,
  onPage,
  className,
}: PaginationProps) {
  const last = Math.max(...pages.filter((p) => p !== "…"))
  return (
    <nav className={cx("rh-pager", className)} aria-label="Pages">
      <span>
        <SkelText>{summary}</SkelText>
      </span>
      <div className="rh-pager__pages">
        <button
          type="button"
          aria-label="Previous page"
          disabled={current <= 1}
          onClick={() => onPage?.(current - 1)}
        >
          <Icon name="chevron-left" />
        </button>
        {pages.map((p, i) =>
          p === "…" ? (
            <span key={i} style={{ padding: "6px 4px" }}>
              …
            </span>
          ) : (
            <button
              key={i}
              type="button"
              aria-current={p === current ? "page" : undefined}
              onClick={() => onPage?.(p)}
            >
              <SkelText>{p}</SkelText>
            </button>
          )
        )}
        <button
          type="button"
          aria-label="Next page"
          disabled={current >= last}
          onClick={() => onPage?.(current + 1)}
        >
          <Icon name="chevron-right" />
        </button>
      </div>
    </nav>
  )
}
