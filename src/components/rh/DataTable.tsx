import { SkelText } from "./Skeleton"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type DataTableProps = {
  columns: Array<{
    key: string
    label: string
    numeric?: boolean
    width?: number | string
  }>
  /** A row's `key` cell, when given, is its React key. */
  rows: Array<Record<string, ReactNode>>
  className?: string
}

/** A table of rows. A plain text or number cell is data, so it shimmers in a skeleton. */
export function DataTable({ columns, rows, className }: DataTableProps) {
  return (
    <div className={cx("rh-tablewrap", className)}>
      <table className="rh-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className={c.numeric ? "num" : undefined}
                style={c.width ? { width: c.width } : undefined}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={typeof r.key === "string" ? r.key : i}>
              {columns.map((c) => (
                <td key={c.key} className={c.numeric ? "num" : undefined}>
                  {typeof r[c.key] === "string" ||
                  typeof r[c.key] === "number" ? (
                    <SkelText>{r[c.key]}</SkelText>
                  ) : (
                    r[c.key]
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
