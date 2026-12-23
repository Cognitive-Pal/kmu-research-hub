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
export const needsAdmin = (r: Pick<InstituteListRow, "stage" | "admins">) =>
  r.admins === 0 && r.stage !== "requested" && r.stage !== "declined"

export function NoAdminChip() {
  return (
    <span className="no-admin">
      <Icon name="alert" />
      No admin
    </span>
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
        a: needsAdmin(r) ? <NoAdminChip /> : r.admins ? "Assigned" : "–",
        p: count(r.programs),
        v: count(r.supervisors),
        n: count(r.students),
      }))}
    />
  )
}

const SAMPLE = [
  ["Institute of Physical Medicine and Rehabilitation", "IPMR", "live"],
  ["Peshawar Institute of Cardiology", "PIC", "live"],
  ["Institute of Public Health and Social Sciences", "IPHSS", "setting_up"],
  ["Swat College of Rehabilitation Sciences", "SCRS", "live"],
] as const

/** The table while it loads: the same columns, with rows of typical size. */
export function InstitutesTableSkeleton() {
  return (
    <DataTable
      columns={COLUMNS}
      rows={SAMPLE.map(([name, code, stage]) => ({
        key: code,
        i: (
          <div className="inst">
            <SkelText>{name}</SkelText>
            <span>
              <SkelText>Peshawar</SkelText>
            </span>
          </div>
        ),
        c: (
          <span className="code">
            <SkelText>{code}</SkelText>
          </span>
        ),
        t: <SkelText>Constituent</SkelText>,
        s: (
          <SkelFill>
            <StageChip stage={stage} />
          </SkelFill>
        ),
        a: <SkelText>Assigned</SkelText>,
        p: <SkelText>2</SkelText>,
        v: <SkelText>5</SkelText>,
        n: <SkelText>4</SkelText>,
      }))}
    />
  )
}
