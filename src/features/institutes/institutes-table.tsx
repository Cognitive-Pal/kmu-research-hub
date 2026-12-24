import { Link } from "@tanstack/react-router"
import { DataTable, Icon, SkelFill, SkelText } from "@/components/rh"
import { dayLabel } from "@/domain/dates"
import { StageChip } from "./stage-chip"
import type { InstituteListRow } from "./institutes.queries"

const COLUMNS = [
  { key: "i", label: "Institute" },
  { key: "c", label: "Code" },
  { key: "t", label: "Status" },
  { key: "s", label: "Stage" },
  { key: "a", label: "Admin" },
  { key: "p", label: "Programs", numeric: true },
  { key: "v", label: "Supervisors", numeric: true },
  { key: "n", label: "Students", numeric: true },
]
const count = (n: number) => (n ? n.toLocaleString("en-GB") : "–")

/** Requests and declined institutes never have an admin, so only the others can be missing one. */
const needsAdmin = (r: Pick<InstituteListRow, "stage" | "admins">) =>
  r.admins === 0 && r.stage !== "requested" && r.stage !== "declined"

export function NoAdminChip() {
  return (
    <SkelFill>
      <span className="no-admin">
        <Icon name="alert" />
        No admin
      </span>
    </SkelFill>
  )
}

export function InstitutesTable({ rows }: { rows: Array<InstituteListRow> }) {
  const now = new Date()
  return (
    <DataTable
      columns={COLUMNS}
      rows={rows.map((r) => ({
        key: r.id,
        i: (
          <div className="inst">
            <Link to="/kmu/institutes/$id" params={{ id: r.id }}>
              <SkelText>{r.name}</SkelText>
            </Link>
            <span>
              <SkelText>
                {r.city}
                {r.stage === "requested"
                  ? ` · requested ${dayLabel(r.createdAt, now)}`
                  : ""}
              </SkelText>
            </span>
          </div>
        ),
        c: (
          <span className="code">
            <SkelText>
              {r.stage === "declined" ? r.code.split("-")[0] : r.code}
            </SkelText>
          </span>
        ),
        t: r.status === "constituent" ? "Constituent" : "Affiliated",
        s: <StageChip stage={r.stage} />,
        a: needsAdmin(r) ? <NoAdminChip /> : r.admins ? "Assigned" : "–",
        p: count(r.programs),
        v: count(r.supervisors),
        n: count(r.students),
      }))}
    />
  )
}
