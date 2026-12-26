import { SkelFill, SkelText } from "@/components/rh"
import type { SupervisorOption } from "./research.queries"

/** Supervisors of the student's institute as radio rows; full ones cannot be chosen. */
export function SupervisorPicker({
  options,
  value,
  onChange,
  error,
}: {
  options: Array<SupervisorOption>
  value: string | null
  onChange: (userId: string) => void
  error?: string
}) {
  if (!options.length)
    return (
      <p className="pick__empty">
        Your institute has not added supervisors yet. Ask your institute admin.
      </p>
    )
  return (
    <fieldset className="pick" aria-invalid={error ? "true" : undefined}>
      <legend className="rh-field__label" data-required="">
        Supervisor
      </legend>
      {options.map((s) => (
        <label className="pick__row" key={s.userId} data-full={s.full}>
          <SkelFill>
            <input
              type="radio"
              name="supervisor"
              value={s.userId}
              checked={value === s.userId}
              disabled={s.full}
              onChange={() => onChange(s.userId)}
            />
          </SkelFill>
          <span className="pick__txt">
            <span className="pick__name">
              <SkelText>{s.name}</SkelText>
            </span>
            <span className="pick__sub">
              <SkelText>
                {[s.designation, s.interests.slice(0, 3).join(", ")]
                  .filter(Boolean)
                  .join(" · ")}
              </SkelText>
            </span>
          </span>
          <span className="pick__places">
            <SkelText>
              {s.full
                ? "No places left this year"
                : `${s.placesLeft} ${s.placesLeft === 1 ? "place" : "places"} left`}
            </SkelText>
          </span>
        </label>
      ))}
      {error ? <p className="rh-field__error">{error}</p> : null}
    </fieldset>
  )
}
