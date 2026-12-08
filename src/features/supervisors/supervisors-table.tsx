import {
  Button,
  DataTable,
  Icon,
  Person,
  PersonSkeleton,
  SkelFill,
  SkelText,
  StatusBadge,
} from "@/components/rh"
import { RowMenu } from "@/components/app/row-menu"
import { dayLabel } from "@/domain/dates"
import type { RowMenuItem } from "@/components/app/row-menu"
import type { Status } from "@/components/rh"
import type { SupervisorRow } from "./supervisors.queries"

export type RowAction = "new_slip" | "invite" | "deactivate" | "reactivate"

const DAY = 86_400_000
const COLUMNS = [
  { key: "who", label: "Supervisor" },
  { key: "how", label: "Added with", width: 170 },
  { key: "account", label: "Account", width: 230 },
  { key: "wait", label: "Student requests", width: 170 },
  { key: "act", label: "", width: 140 },
]

/** Requests left waiting this many days on someone who never signed in turn amber (spec 6.2). */
export const LATE_AFTER_DAYS = 4
export const isLate = (r: SupervisorRow) =>
  r.account !== "active" &&
  r.waitingRequests > 0 &&
  (r.oldestWaitingDays ?? 0) > LATE_AFTER_DAYS

function account(r: SupervisorRow, now: Date): [Status, string, string | null] {
  switch (r.account) {
    case "active":
      return [
        "accepted",
        "Active",
        r.lastSignInAt
          ? `Last signed in ${dayLabel(r.lastSignInAt, now)}`
          : null,
      ]
    case "not_signed_in":
      return [
        "pending",
        "Not signed in yet",
        r.slipMadeAt ? `Slip made ${dayLabel(r.slipMadeAt, now)}` : null,
      ]
    case "invitation_sent": {
      const days = Math.ceil(
        (r.invitationExpiresAt!.getTime() - now.getTime()) / DAY
      )
      return [
        "awaiting",
        "Invitation sent",
        `Expires in ${days} ${days === 1 ? "day" : "days"}`,
      ]
    }
    case "invitation_expired":
      return ["declined", "Invitation expired", "Send a new one"]
    case "deactivated":
      return ["declined", "Deactivated", null]
  }
}

function waiting(r: SupervisorRow) {
  if (!r.waitingRequests) return <span className="wait muted">None</span>
  const n = `${r.waitingRequests} ${r.waitingRequests === 1 ? "request" : "requests"}`
  return isLate(r) ? (
    <span className="wait wait--late">
      {n} · {r.oldestWaitingDays} days
    </span>
  ) : (
    <span className="wait">{n}</span>
  )
}

function actions(
  r: SupervisorRow,
  onAction: (a: RowAction, r: SupervisorRow) => void
) {
  const item = (label: string, a: RowAction): RowMenuItem => ({
    label,
    onSelect: () => onAction(a, r),
  })
  if (r.account === "deactivated")
    return (
      <div className="act">
        <RowMenu
          label={`More for ${r.name}`}
          items={[item("Reactivate", "reactivate")]}
        />
      </div>
    )
  const invited =
    r.account === "invitation_sent" || r.account === "invitation_expired"
  const primary =
    r.account === "not_signed_in" ? (
      <Button size="sm" icon="key" onClick={() => onAction("new_slip", r)}>
        New slip
      </Button>
    ) : invited ? (
      <Button size="sm" icon="mail" onClick={() => onAction("invite", r)}>
        Resend
      </Button>
    ) : null
  // The menu holds what the row's own button does not.
  const more = [
    ...(r.account === "not_signed_in"
      ? []
      : [item("New sign-in slip", "new_slip")]),
    ...(r.account === "not_signed_in"
      ? [item("Send invitation email", "invite")]
      : []),
    item("Deactivate", "deactivate"),
  ]
  return (
    <div className="act">
      {primary}
      <RowMenu label={`More for ${r.name}`} items={more} />
    </div>
  )
}

export function SupervisorsTable({
  rows,
  onAction,
}: {
  rows: Array<SupervisorRow>
  onAction: (a: RowAction, r: SupervisorRow) => void
}) {
  const now = new Date()
  return (
    <DataTable
      className="acc-t"
      columns={COLUMNS}
      rows={rows.map((r) => {
        const [status, label, sub] = account(r, now)
        const slip = r.addedVia === "slip"
        return {
          key: r.userId,
          who: <Person name={r.name} sub={r.designation} />,
          how: (
            <span className="how">
              <Icon name={slip ? "printer" : "mail"} />
              {slip ? "Sign-in slip" : "Invitation email"}
            </span>
          ),
          account: (
            <div>
              <StatusBadge status={status}>{label}</StatusBadge>
              {sub ? <span className="sub">{sub}</span> : null}
            </div>
          ),
          wait: waiting(r),
          act: actions(r, onAction),
        }
      })}
    />
  )
}

/** The table while it loads: the same columns, with rows of typical size. */
export function SupervisorsTableSkeleton() {
  return (
    <DataTable
      className="acc-t"
      columns={COLUMNS}
      rows={["a", "b", "c", "d"].map((key) => ({
        key,
        who: <PersonSkeleton name="Dr. Farah Naz" sub="Assistant Professor" />,
        how: (
          <SkelFill>
            <span className="how">
              <Icon name="printer" />
              Sign-in slip
            </span>
          </SkelFill>
        ),
        account: (
          <div>
            <SkelFill>
              <StatusBadge status="accepted">Active</StatusBadge>
            </SkelFill>
            <span className="sub">
              <SkelText>Last signed in 5 Dec</SkelText>
            </span>
          </div>
        ),
        wait: (
          <span className="wait">
            <SkelText>None</SkelText>
          </span>
        ),
        act: (
          <div className="act">
            <Button size="sm" variant="quiet" icon="more" iconOnly>
              More
            </Button>
          </div>
        ),
      }))}
    />
  )
}
