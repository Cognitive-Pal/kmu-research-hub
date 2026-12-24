import { AvatarStack } from "./AvatarStack"
import { Button } from "./Button"
import { Icon } from "./Icon"
import { Person } from "./Person"
import { SkelText } from "./Skeleton"
import { SimilarityBadge } from "./SimilarityBadge"
import { cx } from "./cx"
import type { LinkOptions } from "@tanstack/react-router"
import type { BandRules } from "./bands"

export type RequestCardProps = {
  team?: Array<string>
  student: string
  program: string
  semester: number | string
  enrollment: string
  when: string
  title: string
  score: number
  keywords?: Array<string>
  selected?: boolean
  /** Shows the footer with the report link and the accept and decline buttons. */
  actions?: boolean
  reportLink?: LinkOptions
  onAccept?: () => void
  onDecline?: () => void
  rules?: BandRules
  className?: string
}

/** "Ayesha", "Ayesha and Bilal", "Ayesha, Bilal and Sana", "Ayesha and 4 others". */
function listNames(names: Array<string>): string {
  if (names.length < 2) return names[0] ?? ""
  if (names.length > 3) return `${names[0]} and ${names.length - 1} others`
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

export function RequestCard(p: RequestCardProps) {
  const team = p.team && p.team.length > 1 ? p.team : null
  const small = { fontSize: 12.5 }
  return (
    <article
      className={cx("rh-req", p.className)}
      data-selected={p.selected ? "true" : undefined}
    >
      <div className="rh-req__head">
        {team ? (
          <div className="rh-person">
            <AvatarStack names={team} />
            <div className="rh-person__txt">
              <span className="rh-person__name">
                <SkelText>{listNames(team)}</SkelText>
              </span>
              <span className="rh-person__sub">
                <SkelText>
                  Group of {team.length} · {p.program} · Semester {p.semester}
                </SkelText>
              </span>
            </div>
          </div>
        ) : (
          <Person
            name={p.student}
            sub={`${p.program} · Semester ${p.semester}`}
          />
        )}
        <span className="rh-req__time">
          <SkelText>
            <Icon name="clock" />
            {p.when}
          </SkelText>
        </span>
      </div>
      <p className="rh-req__title">
        <SkelText>{p.title}</SkelText>
      </p>
      <div className="rh-req__row">
        <SimilarityBadge score={p.score} rules={p.rules} />
        {team ? (
          <span className="muted" style={small}>
            <SkelText>All {team.length} joined</SkelText>
          </span>
        ) : (
          <span className="rh-mono muted" style={small}>
            <SkelText>{p.enrollment}</SkelText>
          </span>
        )}
        {p.keywords ? (
          <span className="muted" style={small}>
            <SkelText>{p.keywords.join(" · ")}</SkelText>
          </span>
        ) : null}
      </div>
      {p.actions === false ? null : (
        <div className="rh-req__foot">
          <Button
            variant="link"
            size="sm"
            iconRight="arrow-right"
            link={p.reportLink}
          >
            View similarity report
          </Button>
          <div className="rh-req__actions">
            <Button size="sm" onClick={p.onDecline}>
              Decline
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon="check"
              onClick={p.onAccept}
            >
              {team ? "Accept group" : "Accept student"}
            </Button>
          </div>
        </div>
      )}
    </article>
  )
}
