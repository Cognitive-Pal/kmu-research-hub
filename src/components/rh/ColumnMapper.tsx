import { Icon } from "./Icon"
import { Select } from "./Select"
import type { IconName } from "./icon-paths"

type MapState = "auto" | "choose" | "skip"

export type ColumnMapperProps = {
  fields: Array<string>
  rows: Array<{
    column: string
    sample: string
    target?: string
    state: MapState
  }>
  onChange?: (column: string, field: string) => void
}

const MAP_STATE: Record<MapState, [IconName, string]> = {
  auto: ["check-circle", "Matched"],
  choose: ["alert", "Needs a field"],
  skip: ["x", "Skipped"],
}

export function ColumnMapper({ fields, rows, onChange }: ColumnMapperProps) {
  return (
    <div className="rh-tablewrap">
      <table className="rh-table rh-map">
        <thead>
          <tr>
            <th>Column in your file</th>
            <th style={{ width: 24 }} />
            <th style={{ width: 196 }}>Research Hub field</th>
            <th style={{ width: 124 }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const [icon, label] = MAP_STATE[r.state]
            return (
              <tr key={r.column}>
                <td>
                  <div className="rh-map__src">
                    <span className="rh-map__col">{r.column}</span>
                    <span className="rh-map__sample">{r.sample}</span>
                  </div>
                </td>
                <td className="rh-map__arrow">
                  <Icon name="arrow-right" />
                </td>
                <td>
                  <Select
                    options={fields}
                    placeholder="Choose a field"
                    defaultValue={r.target ?? ""}
                    aria-label={`Field for ${r.column}`}
                    onChange={(e) => onChange?.(r.column, e.target.value)}
                  />
                </td>
                <td>
                  <span className={`rh-map__state rh-map__state--${r.state}`}>
                    <Icon name={icon} />
                    {label}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
