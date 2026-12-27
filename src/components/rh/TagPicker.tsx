import { useEffect, useId, useRef, useState } from "react"
import { EditableTag } from "./EditableTag"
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
  /** The key of the chip being corrected; the input takes its place. */
  const [editing, setEditing] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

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
  /** Every chip but the one being corrected. */
  const others = value.filter((t) => key(t) !== editing)
  const picked = new Set(others.map(key))
  const options = Array.isArray(found)
    ? found.filter((t) => !picked.has(key(t)))
    : []
  const optionId = (t: Tag) => `${listId}-${t.id}`

  function close() {
    setQ("")
    setEditing(null)
  }

  /** Adds the tag, or puts it where the corrected chip was. A name already there counts once. */
  function add(t: Tag) {
    const at = value.findIndex((x) => key(x) === editing)
    if (picked.has(key(t))) {
      if (at >= 0) onChange(others)
    } else if (at >= 0) onChange(value.map((x, i) => (i === at ? t : x)))
    else onChange([...value, t])
    close()
  }

  /** The typed text, spelled as the catalogue spells it when it is already there. */
  function addTyped() {
    const name = q.trim().replace(/\s+/g, " ")
    const unchanged = value.some((t) => key(t) === editing && t.name === name)
    if (name.length < MIN_CHARS || unchanged) return close()
    const same = options.find((t) => key(t) === name.toLowerCase())
    add(same ?? { id: "", name })
  }

  function edit(t: Tag) {
    addTyped()
    setEditing(key(t))
    setQ(t.name)
  }

  useEffect(() => {
    if (editing !== null) input.current?.focus()
  }, [editing])

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter while typing a tag must never submit the form around the picker.
    if (e.key === "Enter" && (q.trim() || editing !== null)) {
      e.preventDefault()
      const option = options[active]
      if (option) add(option)
      else addTyped()
      return
    }
    if (e.key === "Escape" && editing !== null) {
      // Leaves the chip as it was, and an open dialog open.
      e.preventDefault()
      e.stopPropagation()
      return close()
    }
    if (!options.length) return
    if (e.key === "ArrowDown")
      setActive(Math.min(active + 1, options.length - 1))
    else if (e.key === "ArrowUp") setActive(Math.max(active - 1, -1))
    else if (e.key === "Escape") setFound(null)
    else return
    e.preventDefault()
  }

  const box = (
    <input
      // Keyed, so it moves to the chip being corrected and back without losing focus.
      key=" input"
      ref={input}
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
  )
  const items = value.map((t) =>
    key(t) === editing ? (
      box
    ) : (
      <EditableTag
        key={key(t)}
        name={t.name}
        retired={t.retired}
        onEdit={() => edit(t)}
        onRemove={() => onChange(value.filter((x) => key(x) !== key(t)))}
      />
    )
  )
  if (!items.includes(box)) items.push(box)

  return (
    <div className="rh-kw rh-tagpick" data-invalid={invalid || undefined}>
      {items}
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
            : `Press Enter to ${editing === null ? "add" : "save"} “${q.trim()}”.`}
        </p>
      ) : null}
    </div>
  )
}
