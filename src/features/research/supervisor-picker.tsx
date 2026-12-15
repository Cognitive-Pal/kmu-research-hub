import { SAMPLE, SkelFill, SkelText } from "@/components/rh"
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
      <legend className="rh-field__label">Supervisor</legend>
      {options.map((s) => (
        <label className="pick__row" key={s.userId} data-full={s.full}>
          <input
            type="radio"
            name="supervisor"
            value={s.userId}
            checked={value === s.userId}
            disabled={s.full}
            onChange={() => onChange(s.userId)}
          />
          <span className="pick__txt">
            <span className="pick__name">{s.name}</span>
            <span className="pick__sub">
              {[s.designation, s.interests.slice(0, 3).join(", ")]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <span className="pick__places">
            {s.full
              ? "No places left this year"
              : `${s.placesLeft} ${s.placesLeft === 1 ? "place" : "places"} left`}
          </span>
        </label>
      ))}
      {error ? <p className="rh-field__error">{error}</p> : null}
    </fieldset>
  )
}

/** The picker while it loads: rows of usual size. */
export function SupervisorPickerSkeleton() {
  return (
    <fieldset className="pick">
      <legend className="rh-field__label">Supervisor</legend>
      {[0, 1, 2].map((i) => (
        <span className="pick__row" key={i}>
          <SkelFill>
            <input type="radio" />
          </SkelFill>
          <span className="pick__txt">
            <span className="pick__name">
              <SkelText>{SAMPLE.supervisor}</SkelText>
            </span>
            <span className="pick__sub">
              <SkelText>Assistant Professor · low back pain, sports</SkelText>
            </span>
          </span>
          <span className="pick__places">
            <SkelText>3 places left</SkelText>
          </span>
        </span>
      ))}
    </fieldset>
  )
}
