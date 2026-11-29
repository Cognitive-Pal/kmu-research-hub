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
                  {r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
