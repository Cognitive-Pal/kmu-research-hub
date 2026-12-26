import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Field, Icon, TextInput } from "@/components/rh"
import { MIN_SEARCH, invitable, searchKey } from "@/domain/team"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { isAppError } from "@/lib/app-error"
import { coAuthorSearchQuery } from "./team.queries"
import type { FoundStudent } from "./team.queries"

const about = (s: FoundStudent) =>
  [s.number, s.cnic ? `CNIC ${s.cnic}` : null, s.programName, s.instituteName]
    .filter(Boolean)
    .join(" · ")

/**
 * Finds co-authors by registration or CNIC number, the closest number first, and keeps the ones
 * picked. The page decides when to invite them.
 */
export function CoAuthorsField({
  researchId,
  placesLeft,
  chosen,
  onChange,
  hint,
}: {
  /** Leave out for a research not saved yet. */
  researchId?: string
  placesLeft: number
  chosen: Array<FoundStudent>
  onChange: (next: Array<FoundStudent>) => void
  hint: string
}) {
  const [text, setText] = useState("")
  const query = useDebouncedValue(text, 400)
  const typed = searchKey(text).length
  const searching = typed >= MIN_SEARCH
  const { data, error, isFetching } = useQuery({
    ...coAuthorSearchQuery(researchId, query),
    placeholderData: keepPreviousData,
  })
  const picked = new Set(chosen.map((s) => s.userId))
  const found = searching ? data?.filter((s) => !picked.has(s.userId)) : null
  const full = chosen.length >= placesLeft
  const settling = isFetching || query !== text

  return (
    <div className="invite-form">
      {chosen.length ? (
        <ul className="coauth" aria-label="Chosen co-authors">
          {chosen.map((s) => (
            <li key={s.userId}>
              <span>
                <b>{s.name}</b>
                <small>{about(s)}</small>
              </span>
              <Button
                size="sm"
                variant="quiet"
                icon="x"
                iconOnly
                onClick={() =>
                  onChange(chosen.filter((c) => c.userId !== s.userId))
                }
              >
                {`Remove ${s.name}`}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <Field
        label="Co-authors"
        htmlFor="coauthors"
        optional
        count={`${chosen.length} of ${placesLeft}`}
        hint={full ? "The team is full." : hint}
      >
        <TextInput
          id="coauthors"
          value={text}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          disabled={full}
          placeholder="Registration number or CNIC"
          aria-describedby="coauthors-hint"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Results come while typing; Enter must not submit the form around the field.
            if (e.key === "Enter") e.preventDefault()
          }}
        />
      </Field>
      <div className="coauth__found" aria-live="polite">
        {full || !typed ? null : !searching ? (
          <p>Type at least {MIN_SEARCH} letters or digits.</p>
        ) : error && !settling ? (
          <p>
            {isAppError(error)
              ? error.message
              : "Could not search. Check your connection and type again."}
          </p>
        ) : !found ? (
          <p>Searching…</p>
        ) : found.length ? (
          <ul className="coauth rh-busy" aria-busy={settling}>
            {found.map((s) => (
              <li key={s.userId}>
                <span>
                  <b>{s.name}</b>
                  <small>{about(s)}</small>
                  {s.result === "ready" ? null : (
                    <small className="coauth__note">
                      <Icon name="alert" />
                      {s.note}
                    </small>
                  )}
                </span>
                {invitable(s.result) ? (
                  <Button
                    size="sm"
                    icon="plus"
                    aria-label={`Add ${s.name}`}
                    onClick={() => {
                      onChange([...chosen, s])
                      setText("")
                    }}
                  >
                    Add
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : settling ? (
          <p>Searching…</p>
        ) : (
          <p>
            No student has a number like this. They must register and add their
            registration number or CNIC first.
          </p>
        )}
      </div>
    </div>
  )
}
