import { Icon } from "@/components/rh"

/** The password rules in plain words, ticked as they are met. */
export function PasswordRules({
  rules,
}: {
  rules: Array<{ label: string; ok: boolean }>
}) {
  return (
    <div className="rules" aria-live="polite">
      {rules.map((r) => (
        <span key={r.label} className={r.ok ? "ok" : undefined}>
          <Icon name={r.ok ? "check" : "info"} />
          {r.label}
        </span>
      ))}
    </div>
  )
}
