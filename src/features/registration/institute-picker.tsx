import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Combobox } from "@/components/rh"
import { standingOf } from "@/domain/institute-choice"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import {
  instituteChoiceQuery,
  instituteSearchQuery,
} from "./institute-choice.queries"
import type { ComboboxOption } from "@/components/rh"
import type { FoundInstitute } from "./institute-choice.queries"

const OTHER: ComboboxOption = {
  value: "other",
  label: "Other, please specify",
  description: "My institute is not in this list",
}
const TYPING_PAUSE_MS = 200

const optionOf = (i: FoundInstitute): ComboboxOption => ({
  value: i.id,
  label: `${i.name} (${i.code})`,
  description: `${i.city} · ${standingOf(i.live).label}`,
})

export type InstitutePickerProps = {
  id: string
  name?: string
  value: string
  onChange: (id: string) => void
  /** Offers "Other, please specify" at the end, for an institute not on Research Hub. */
  withOther?: boolean
  invalid?: boolean
  "aria-describedby"?: string
}

/**
 * Picks one open institute by searching on the server: only a page of matches is ever loaded,
 * each with its city and whether it is open or still getting ready.
 */
export function InstitutePicker({
  id,
  name,
  value,
  onChange,
  withOther,
  invalid,
  "aria-describedby": describedBy,
}: InstitutePickerProps) {
  const [typed, setTyped] = useState("")
  const { data: chosen } = useQuery(instituteChoiceQuery(value))
  const chosenOption = chosen ? optionOf(chosen.institute) : null
  // Once picked, the input shows the label: list from the start again rather than search for it.
  const q = useDebouncedValue(
    typed === chosenOption?.label || typed === OTHER.label ? "" : typed,
    TYPING_PAUSE_MS
  )
  const { data: found, isFetching } = useQuery(instituteSearchQuery(q))

  const options = (found?.institutes ?? []).map(optionOf)
  if (chosenOption && !options.some((o) => o.value === value))
    options.unshift(chosenOption)
  if (withOther) options.push(OTHER)

  const shown = found?.institutes.length ?? 0
  const total = found?.total ?? 0
  const footer = isFetching
    ? "Searching…"
    : total === 0
      ? q
        ? "No institute matches. Try part of the name, the city or the code."
        : "No institute has joined Research Hub yet."
      : total > shown
        ? `Showing ${shown} of ${total}. Keep typing to narrow the list.`
        : undefined

  return (
    <Combobox
      id={id}
      name={name}
      value={value}
      onValueChange={onChange}
      onSearch={setTyped}
      options={options}
      footer={footer}
      placeholder="Type your institute's name, city or code"
      aria-invalid={invalid ? "true" : undefined}
      aria-describedby={describedBy}
    />
  )
}
