import { useEffect, useId, useState } from "react"
import { Icon } from "./Icon"
import type { KeyboardEvent } from "react"
import type { Tag } from "@/domain/tags"

const MIN_CHARS = 2
const TYPING_PAUSE_MS = 200

export type TagPickerProps = {
  id?: string
  /** A retired tag stays on the person until they remove it. */
  value: Array<Tag & { retired?: boolean }>
  onChange: (next: Array<Tag>) => void
  /** Suggestions for what was typed. Keep the function stable between renders. */
  search: (q: string) => Promise<Array<Tag>>
  placeholder?: string
  invalid?: boolean
  "aria-describedby"?: string
}

/** Chips like KeywordInput, with suggestions from a stored list. Typed text becomes a chip with no id. */
export function TagPicker({
  id,
  value,
  onChange,
  search,
  placeholder,
  invalid,
  "aria-describedby": describedBy,
}: TagPickerProps) {
  const listId = useId()
  const [q, setQ] = useState("")
  /** null until a search has answered. */
  const [found, setFound] = useState<Array<Tag> | "failed" | null>(null)
  /** -1 while no suggestion is chosen with the arrow keys: Enter then adds the typed text. */
  const [active, setActive] = useState(-1)

  useEffect(() => {
    setFound(null)
    const term = q.trim()
    if (term.length < MIN_CHARS) return
    let stale = false
    const show = (result: Array<Tag> | "failed") => {
      if (stale) return
      setFound(result)
      setActive(-1)
    }
    const timer = setTimeout(() => {
      search(term).then(show, () => show("failed"))
    }, TYPING_PAUSE_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [q, search])

  const key = (t: Tag) => t.name.toLowerCase()
  const picked = new Set(value.map(key))
  const options = Array.isArray(found)
    ? found.filter((t) => !picked.has(key(t)))
    : []
  const optionId = (t: Tag) => `${listId}-${t.id}`

  const add = (t: Tag) => {
    if (!picked.has(key(t))) onChange([...value, t])
    setQ("")
  }

  /** The typed text, spelled as the catalogue spells it when it is already there. */
  function addTyped() {
    const name = q.trim().replace(/\s+/g, " ")
    if (name.length < MIN_CHARS) return setQ("")
    const same = options.find((t) => key(t) === name.toLowerCase())
    add(same ?? { id: "", name })
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter while typing a tag must never submit the form around the picker.
    if (e.key === "Enter" && q.trim()) {
      e.preventDefault()
      const option = options[active]
      if (option) add(option)
      else addTyped()
      return
    }
    if (!options.length) return
    if (e.key === "ArrowDown")
      setActive(Math.min(active + 1, options.length - 1))
    else if (e.key === "ArrowUp") setActive(Math.max(active - 1, -1))
    else if (e.key === "Escape") setFound(null)
    else return
    e.preventDefault()
  }

  return (
    <div className="rh-kw rh-tagpick" data-invalid={invalid || undefined}>
      {value.map((t) => (
        <span
          className="rh-tag"
          key={key(t)}
          data-retired={t.retired || undefined}
        >
          {t.name}
          <button
            type="button"
            aria-label={`Remove ${t.name}`}
            onClick={() => onChange(value.filter((x) => key(x) !== key(t)))}
          >
            <Icon name="x" />
          </button>
        </span>
      ))}
      <input
        id={id}
        role="combobox"
        autoComplete="off"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          options[active] ? optionId(options[active]) : undefined
        }
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={q}
        placeholder={
          value.length ? "Add another" : (placeholder ?? "Type and press Enter")
        }
        onChange={(e) => setQ(e.target.value)}
        // Leaving the field keeps what was typed, so it is not lost on Continue.
        onBlur={addTyped}
        onKeyDown={onKeyDown}
      />
      {options.length ? (
        <ul className="rh-tagpick__pop" role="listbox" id={listId}>
          {options.map((t, i) => (
            <li
              key={t.id}
              id={optionId(t)}
              role="option"
              aria-selected={i === active}
              ref={(el) => {
                if (i === active) el?.scrollIntoView({ block: "nearest" })
              }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(t)}
            >
              {t.name}
            </li>
          ))}
        </ul>
      ) : found ? (
        <p className="rh-tagpick__pop rh-tagpick__note" role="status">
          {found === "failed"
            ? "Could not search. Check your connection and type again."
            : `Press Enter to add “${q.trim()}”.`}
        </p>
      ) : null}
    </div>
  )
}
