import { useEffect, useRef, useState } from "react"
import { EditableTag } from "./EditableTag"

export type KeywordInputProps = {
  id?: string
  keywords?: Array<string>
  max?: number
  placeholder?: string
  onChange?: (keywords: Array<string>) => void
}

export function KeywordInput({
  id,
  keywords = [],
  max = 6,
  placeholder,
  onChange,
}: KeywordInputProps) {
  const [list, setList] = useState(keywords)
  const [draft, setDraft] = useState("")
  /** The keyword being corrected; the input takes its place. */
  const [editing, setEditing] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const update = (next: Array<string>) => {
    setList(next)
    onChange?.(next)
  }
  const close = () => {
    setDraft("")
    setEditing(null)
  }
  /** Adds the typed keyword, or puts it where the corrected one was. */
  const add = () => {
    const v = draft.trim().replace(/,$/, "")
    if (editing !== null) {
      if (v && v !== editing)
        update(
          list.includes(v)
            ? list.filter((x) => x !== editing)
            : list.map((x) => (x === editing ? v : x))
        )
      return close()
    }
    if (!v || list.length >= max || list.includes(v)) return
    update([...list, v])
    setDraft("")
  }
  useEffect(() => {
    if (editing !== null) input.current?.focus()
  }, [editing])

  const box = (
    <input
      // Keyed, so it moves to the keyword being corrected and back without losing focus.
      key=" input"
      ref={input}
      id={id}
      value={draft}
      placeholder={
        list.length
          ? "Add another"
          : (placeholder ?? "Type a keyword, press Enter")
      }
      onChange={(e) => setDraft(e.target.value)}
      // Leaving the field keeps what was typed, so a last keyword is not lost.
      onBlur={add}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === ",") {
          e.preventDefault()
          add()
        } else if (e.key === "Escape" && editing !== null) {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
    />
  )
  const items = list.map((k) =>
    k === editing ? (
      box
    ) : (
      <EditableTag
        key={k}
        name={k}
        onEdit={() => {
          add()
          setEditing(k)
          setDraft(k)
        }}
        onRemove={() => update(list.filter((x) => x !== k))}
      />
    )
  )
  // In the same list as the chips, so React moves the input instead of making a new one.
  if (editing === null && list.length < max) items.push(box)
  return <div className="rh-kw">{items}</div>
}
