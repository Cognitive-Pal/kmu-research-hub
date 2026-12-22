import {
  Button,
  DataTable,
  Person,
  PersonSkeleton,
  SkelFill,
  SkelText,
  StatusBadge,
} from "@/components/rh"
import { RowMenu } from "@/components/app/row-menu"
import { dayLabel } from "@/domain/dates"
import { formatCnic, formatMobile } from "@/domain/students"
import type { SupervisorRow } from "./supervisors.queries"

export type RowAction = "deactivate" | "reactivate"

const COLUMNS = [
  { key: "who", label: "Supervisor" },
  { key: "identity", label: "CNIC and mobile", width: 190 },
  { key: "joined", label: "Registered", width: 130 },
  { key: "account", label: "Account", width: 200 },
  { key: "wait", label: "Student requests", width: 150 },
  { key: "act", label: "", width: 150 },
]

function identity(r: SupervisorRow) {
  return (
    <div>
      <span className="tnum">{r.cnic ? formatCnic(r.cnic) : "Not given"}</span>
      {r.mobile ? (
        <span className="sub tnum">{formatMobile(r.mobile)}</span>
      ) : null}
    </div>
  )
}

function account(r: SupervisorRow, now: Date) {
  if (!r.active) return <StatusBadge status="declined">Deactivated</StatusBadge>
  return (
    <div>
      <StatusBadge status="accepted">Active</StatusBadge>
      {r.lastSignInAt ? (
        <span className="sub">
          Last signed in {dayLabel(r.lastSignInAt, now)}
        </span>
      ) : null}
    </div>
  )
}

function waiting(r: SupervisorRow) {
  if (!r.waitingRequests) return <span className="wait muted">None</span>
  return (
    <span className="wait">
      {r.waitingRequests} {r.waitingRequests === 1 ? "request" : "requests"}
    </span>
  )
}

export function SupervisorsTable({
  rows,
  onAction,
  onChecked,
}: {
  rows: Array<SupervisorRow>
  onAction: (a: RowAction, r: SupervisorRow) => void
  onChecked: (r: SupervisorRow) => void
}) {
  const now = new Date()
  return (
    <DataTable
      className="acc-t"
      columns={COLUMNS}
      rows={rows.map((r) => ({
        key: r.userId,
        who: <Person name={r.name} sub={r.designation} />,
        identity: identity(r),
        joined: (
          <div>
            <span>{dayLabel(r.registeredAt, now)}</span>
            {r.isNew ? (
              <span className="sub">
                <StatusBadge status="pending">New</StatusBadge>
              </span>
            ) : null}
          </div>
        ),
        account: account(r, now),
        wait: waiting(r),
        act: (
          <div className="act">
            {r.isNew ? (
              <Button size="sm" icon="check" onClick={() => onChecked(r)}>
                Mark checked
              </Button>
            ) : null}
            <RowMenu
              label={`More for ${r.name}`}
              items={[
                r.active
                  ? {
                      label: "Deactivate",
                      onSelect: () => onAction("deactivate", r),
                    }
                  : {
                      label: "Reactivate",
                      onSelect: () => onAction("reactivate", r),
                    },
              ]}
            />
          </div>
        ),
      }))}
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
        identity: (
          <div>
            <SkelText>17301-1234567-1</SkelText>
            <span className="sub">
              <SkelText>0333-9182736</SkelText>
            </span>
          </div>
        ),
        joined: <SkelText>5 Dec</SkelText>,
        account: (
          <SkelFill>
            <StatusBadge status="accepted">Active</StatusBadge>
          </SkelFill>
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
