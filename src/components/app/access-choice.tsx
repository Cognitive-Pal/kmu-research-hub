import type { Access } from "@/domain/staff"

const OPTIONS: Array<{ value: Access; title: string; note: string }> = [
  {
    value: "slip",
    title: "I will give the sign-in details",
    note: "No email is sent. You get a sign-in slip to print or hand over.",
  },
  {
    value: "invitation",
    title: "Send an invitation email",
    note: "They set their own password from a link that lasts 7 days.",
  },
]

/** The two radio cards: sign-in slip or invitation email. */
export function AccessChoice({
  legend,
  value,
  onChange,
}: {
  legend: string
  value: Access
  onChange: (v: Access) => void
}) {
  return (
    <fieldset className="choice-set">
      <legend className="rh-field__label">{legend}</legend>
      <div className="choice choice--stack">
        {OPTIONS.map((o) => (
          <label key={o.value} data-on={value === o.value}>
            <input
              type="radio"
              name="access"
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            <span className="radio" aria-hidden="true" />
            <div>
              <b>{o.title}</b>
              <span>{o.note}</span>
            </div>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
