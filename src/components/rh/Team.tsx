import { Button } from "./Button"
import { Person } from "./Person"
import { StatusBadge } from "./StatusBadge"
import { cx } from "./cx"
import type { Status } from "./StatusBadge"

type MemberStatus = "joined" | "invited" | "declined" | "approval"

export type TeamProps = {
  members: Array<{
    name: string
    sub?: string
    role: string
    status?: MemberStatus
    you?: boolean
    locked?: boolean
  }>
  removable?: boolean
  onRemove?: (name: string) => void
  className?: string
}

const TEAM_STATUS: Record<MemberStatus, [Status, string]> = {
  joined: ["accepted", "Joined"],
  invited: ["awaiting", "Invite sent"],
  declined: ["declined", "Declined"],
  approval: ["pending", "Waiting for admin"],
}

export function Team({ members, removable, onRemove, className }: TeamProps) {
  return (
    <ul className={cx("rh-team", className)}>
      {members.map((m) => {
        const st = m.status ? TEAM_STATUS[m.status] : undefined
        return (
          <li className="rh-team__row" key={m.name}>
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
                onClick={() => onRemove?.(m.name)}
              >
                Remove {m.name}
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
