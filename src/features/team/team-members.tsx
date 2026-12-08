import { useState } from "react"
import {
  Button,
  Notice,
  Panel,
  PersonSkeleton,
  SAMPLE,
  SearchBar,
  SkelFill,
  SkelText,
  StatusBadge,
  Team,
} from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { useRemoveMember } from "./team.mutations"
import type { TeamView } from "./team.queries"

type Filter = "all" | "joined" | "invited" | "declined" | "approval"
type Member = TeamView["members"][number]

const FILTERS: Array<[Filter, string]> = [
  ["all", "All"],
  ["joined", "Joined"],
  ["invited", "Invited"],
  ["approval", "Waiting for admin"],
  ["declined", "Declined"],
]
/** Search shows once the team is bigger than this; the list folds after it. */
const SHORT_LIST = 6

const filterOf = (m: Member): Filter =>
  m.status === "awaiting_admins"
    ? "approval"
    : m.status === "expired"
      ? "declined"
      : (m.status as Filter)

const teamStatus = (m: Member) =>
  m.status === "awaiting_admins"
    ? ("approval" as const)
    : (m.status as "joined" | "invited" | "declined" | "expired")

/** Everyone on the team with status filters, search on big teams, and remove or leave. */
export function TeamMembers({ team }: { team: TeamView }) {
  const remove = useRemoveMember()
  const [filter, setFilter] = useState<Filter>("all")
  const [query, setQuery] = useState("")
  const [showAll, setShowAll] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const count = (f: Filter) =>
    f === "all"
      ? team.members.length
      : team.members.filter((m) => filterOf(m) === f).length
  const shown = team.members.filter(
    (m) =>
      (filter === "all" || filterOf(m) === filter) &&
      m.name.toLowerCase().includes(query.toLowerCase())
  )
  const visible = showAll ? shown : shown.slice(0, SHORT_LIST + 2)
  const canLeave = (m: Member) =>
    m.you && m.role === "co_author" && team.stage === "draft"
  const removable = (m: Member) =>
    ["joined", "invited", "awaiting_admins"].includes(m.status) &&
    m.role !== "lead" &&
    (team.canManage || canLeave(m))

  async function onRemove(memberId: string) {
    setError(null)
    try {
      await remove.mutateAsync({ memberId })
    } catch (err) {
      setError(isAppError(err) ? err.message : "Something went wrong.")
    }
  }

  return (
    <Panel title="Students">
      <div className="team-head">
        <div className="chips" role="group" aria-label="Filter the team">
          {FILTERS.filter(([f]) => f === "all" || count(f) > 0).map(
            ([f, label]) => (
              <button
                key={f}
                type="button"
                className="chip"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {label} <b>{count(f)}</b>
              </button>
            )
          )}
        </div>
        {team.members.length > SHORT_LIST ? (
          <SearchBar
            size="md"
            label="Search the team"
            placeholder="Search the team"
            onSearch={setQuery}
          />
        ) : null}
      </div>
      <Team
        removable
        removeLabel={(name) =>
          team.members.find((m) => m.name === name)?.you
            ? "Leave the team"
            : `Remove ${name}`
        }
        onRemove={onRemove}
        members={visible.map((m) => ({
          id: m.memberId,
          name: m.name,
          sub: [
            m.programCode,
            m.semester ? `Semester ${m.semester}` : null,
            m.crossInstitute ? m.institute : null,
          ]
            .filter(Boolean)
            .join(" · "),
          role: m.role === "lead" ? "Lead author" : "Co-author",
          status: teamStatus(m),
          you: m.you,
          locked: !removable(m),
        }))}
      />
      {shown.length > visible.length ? (
        <div className="team-more">
          <Button
            variant="link"
            iconRight="chevron-down"
            onClick={() => setShowAll(true)}
          >
            Show all {shown.length}
          </Button>
        </div>
      ) : null}
      {error ? <Notice tone="blocked">{error}</Notice> : null}
    </Panel>
  )
}

/** The list while it loads: the lead and one co-author. */
export function TeamMembersSkeleton() {
  return (
    <Panel title="Students">
      <div className="team-head">
        <div className="chips">
          {["All", "Joined"].map((label) => (
            <span key={label} className="chip">
              {label}{" "}
              <b>
                <SkelText>2</SkelText>
              </b>
            </span>
          ))}
        </div>
      </div>
      <ul className="rh-team">
        {["Lead author", "Co-author"].map((role) => (
          <li className="rh-team__row" key={role}>
            <PersonSkeleton name={SAMPLE.student} sub="DPT · Semester 9" />
            <span className="rh-team__role">{role}</span>
            <span className="rh-team__status">
              <SkelFill>
                <StatusBadge status="accepted">Joined</StatusBadge>
              </SkelFill>
            </span>
            <span />
          </li>
        ))}
      </ul>
    </Panel>
  )
}
