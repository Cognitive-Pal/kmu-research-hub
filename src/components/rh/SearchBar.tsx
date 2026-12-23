import { useEffect, useRef } from "react"
import { Button } from "./Button"
import { Icon } from "./Icon"
import { cx } from "./cx"

/** How long typing must pause before a live search runs. */
const LIVE_DELAY_MS = 250

export type SearchBarProps = {
  size?: "lg" | "md"
  value?: string
  placeholder?: string
  label?: string
  /** Without it the form submits natively as `?q=`. */
  onSearch?: (query: string) => void
  /** Calls `onSearch` as the person types, after a short pause, not only on Enter. */
  live?: boolean
  className?: string
}

export function SearchBar({
  size = "lg",
  value,
  placeholder,
  label,
  onSearch,
  live,
  className,
}: SearchBarProps) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <form
      className={cx("rh-search", size === "md" && "rh-search--md", className)}
      role="search"
      onSubmit={(e) => {
        if (!onSearch) return
        e.preventDefault()
        clearTimeout(timer.current)
        onSearch(String(new FormData(e.currentTarget).get("q") ?? "").trim())
      }}
    >
      <Icon name="search" />
      <input
        type="search"
        name="q"
        aria-label={label ?? "Search research"}
        placeholder={placeholder ?? "Search by title, keyword or supervisor"}
        defaultValue={value}
        onChange={
          live && onSearch
            ? (e) => {
                const q = e.currentTarget.value.trim()
                clearTimeout(timer.current)
                timer.current = setTimeout(() => onSearch(q), LIVE_DELAY_MS)
              }
            : undefined
        }
      />
      {size === "lg" ? (
        <Button variant="primary" type="submit">
          Search
        </Button>
      ) : null}
    </form>
  )
}
