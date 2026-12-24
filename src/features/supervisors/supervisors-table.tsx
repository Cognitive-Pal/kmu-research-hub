import {
  Button,
  DataTable,
  Person,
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
      <span className="tnum">
        <SkelText>{r.cnic ? formatCnic(r.cnic) : "Not given"}</SkelText>
      </span>
      {r.mobile ? (
        <span className="sub tnum">
          <SkelText>{formatMobile(r.mobile)}</SkelText>
        </span>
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
          <SkelText>Last signed in {dayLabel(r.lastSignInAt, now)}</SkelText>
        </span>
      ) : null}
    </div>
  )
}

function waiting(r: SupervisorRow) {
  return (
    <span className={r.waitingRequests ? "wait" : "wait muted"}>
      <SkelText>
        {r.waitingRequests
          ? `${r.waitingRequests} ${r.waitingRequests === 1 ? "request" : "requests"}`
          : "None"}
      </SkelText>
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
            <span>
              <SkelText>{dayLabel(r.registeredAt, now)}</SkelText>
            </span>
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
