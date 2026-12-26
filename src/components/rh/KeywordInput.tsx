import { useState } from "react"
import { Icon } from "./Icon"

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
  const update = (next: Array<string>) => {
    setList(next)
    onChange?.(next)
  }
  const add = (raw: string) => {
    const v = raw.trim().replace(/,$/, "")
    if (!v || list.length >= max || list.includes(v)) return
    update([...list, v])
    setDraft("")
  }
  return (
    <div className="rh-kw">
      {list.map((k) => (
        <span className="rh-tag" key={k}>
          {k}
          <button
            type="button"
            aria-label={`Remove ${k}`}
            onClick={() => update(list.filter((x) => x !== k))}
          >
            <Icon name="x" />
          </button>
        </span>
      ))}
      {list.length < max ? (
        <input
          id={id}
          value={draft}
          placeholder={
            list.length
              ? "Add another"
              : (placeholder ?? "Type a keyword, press Enter")
          }
          onChange={(e) => setDraft(e.target.value)}
          // Leaving the field keeps what was typed, so a last keyword is not lost.
          onBlur={() => add(draft)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              add(draft)
            }
          }}
        />
      ) : null}
    </div>
  )
}
