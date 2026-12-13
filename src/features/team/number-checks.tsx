import { Icon } from "@/components/rh"
import type { InviteCheck } from "@/domain/team"

const ICON: Record<
  InviteCheck["result"],
  ["check-circle" | "alert" | "block", string]
> = {
  ready: ["check-circle", "ok"],
  cross_institute: ["alert", "warn"],
  team_full: ["alert", "warn"],
  not_found: ["block", "bad"],
  in_other_research: ["block", "bad"],
  already_in_team: ["block", "bad"],
  is_you: ["block", "bad"],
}

/** Numbers that can be invited: at once, or after both institute admins agree. */
export const invitable = (c: InviteCheck) =>
  c.result === "ready" || c.result === "cross_institute"

/** What each checked enrollment number would become. */
export function NumberChecks({ checks }: { checks: Array<InviteCheck> }) {
  return (
    <ul className="result" aria-live="polite">
      {checks.map((c) => (
        <li key={c.enrollmentNo}>
          <Icon name={ICON[c.result][0]} className={ICON[c.result][1]} />
          <span>
            <b>{c.name ?? c.enrollmentNo}</b>
            {c.name ? (
              <span className="rh-mono"> · {c.enrollmentNo}</span>
            ) : null}{" "}
            · {c.note}
          </span>
        </li>
      ))}
    </ul>
  )
}
