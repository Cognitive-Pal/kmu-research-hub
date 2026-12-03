import { Link } from "@tanstack/react-router"
import { DataTable } from "@/components/rh"
import { dayLabel } from "@/domain/dates"
import { StageChip } from "./stage-chip"
import type { InstituteListRow } from "./institutes.queries"

const COLUMNS = [
  { key: "i", label: "Institute" },
  { key: "c", label: "Code" },
  { key: "t", label: "Status" },
  { key: "s", label: "Stage" },
  { key: "p", label: "Programs", numeric: true },
  { key: "v", label: "Supervisors", numeric: true },
  { key: "n", label: "Students", numeric: true },
]
const count = (n: number) => (n ? n.toLocaleString("en-GB") : "–")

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
              {r.name}
            </Link>
            <span>
              {r.city}
              {r.stage === "requested"
                ? ` · requested ${dayLabel(r.createdAt, now)}`
                : ""}
            </span>
          </div>
        ),
        c: (
          <span className="code">
            {r.stage === "declined" ? r.code.split("-")[0] : r.code}
          </span>
        ),
        t: r.status === "constituent" ? "Constituent" : "Affiliated",
        s: <StageChip stage={r.stage} />,
        p: count(r.programs),
        v: count(r.supervisors),
        n: count(r.students),
      }))}
    />
  )
}
