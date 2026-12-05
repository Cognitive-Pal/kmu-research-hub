import { Button } from "./Button"
import { Person } from "./Person"
import { StatusBadge } from "./StatusBadge"
import { cx } from "./cx"
import type { Status } from "./StatusBadge"

type MemberStatus = "joined" | "invited" | "declined" | "expired" | "approval"

export type TeamProps = {
  members: Array<{
    /** Defaults to the name; give one when two members can share a name. */
    id?: string
    name: string
    sub?: string
    role: string
    status?: MemberStatus
    you?: boolean
    locked?: boolean
  }>
  removable?: boolean
  /** Called with the member's id (or name). */
  onRemove?: (id: string) => void
  /** The remove button's label, per member. Defaults to "Remove {name}". */
  removeLabel?: (name: string) => string
  className?: string
}

const TEAM_STATUS: Record<MemberStatus, [Status, string]> = {
  joined: ["accepted", "Joined"],
  invited: ["awaiting", "Invite sent"],
  declined: ["declined", "Declined"],
  expired: ["declined", "Expired"],
  approval: ["pending", "Waiting for admin"],
}

export function Team({
  members,
  removable,
  onRemove,
  removeLabel = (name) => `Remove ${name}`,
  className,
}: TeamProps) {
  return (
    <ul className={cx("rh-team", className)}>
      {members.map((m) => {
        const st = m.status ? TEAM_STATUS[m.status] : undefined
        return (
          <li className="rh-team__row" key={m.id ?? m.name}>
            <Person name={m.name} sub={m.sub} />
            <span className="rh-team__role">
              {m.role}
              {m.you ? <span className="rh-team__you">You</span> : null}
            </span>
            <span className="rh-team__status">
              {st ? <StatusBadge status={st[0]}>{st[1]}</StatusBadge> : null}
            </span>
            {removable && !m.locked ? (
              <Button
                variant="quiet"
                size="sm"
                icon="x"
                iconOnly
                onClick={() => onRemove?.(m.id ?? m.name)}
              >
                {removeLabel(m.name)}
              </Button>
            ) : (
              <span />
            )}
          </li>
        )
      })}
    </ul>
  )
}
