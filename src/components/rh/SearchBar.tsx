import { Button } from "./Button"
import { Icon } from "./Icon"
import { cx } from "./cx"

export type SearchBarProps = {
  size?: "lg" | "md"
  value?: string
  placeholder?: string
  label?: string
  /** Without it the form submits natively as `?q=`. */
  onSearch?: (query: string) => void
  className?: string
}

export function SearchBar({
  size = "lg",
  value,
  placeholder,
  label,
  onSearch,
  className,
}: SearchBarProps) {
  return (
    <form
      className={cx("rh-search", size === "md" && "rh-search--md", className)}
      role="search"
      onSubmit={(e) => {
        if (!onSearch) return
        e.preventDefault()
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
      />
      {size === "lg" ? (
        <Button variant="primary" type="submit">
          Search
        </Button>
      ) : null}
    </form>
  )
}
