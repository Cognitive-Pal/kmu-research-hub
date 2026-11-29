import { Bar } from "./Bar"
import { StatusBadge } from "./StatusBadge"
import { cx } from "./cx"
import type { BandRules } from "./bands"

export type LayerScoresProps = {
  exact: boolean
  wording: number
  meaning: number
  rules?: BandRules
  className?: string
}

export function LayerScores({
  exact,
  wording,
  meaning,
  rules,
  className,
}: LayerScoresProps) {
  return (
    <div className={cx("rh-layers", className)}>
      <span className="rh-layers__name">Exact title</span>
      <span>
        {exact ? (
          <StatusBadge status="rejected">Same title</StatusBadge>
        ) : (
          <span className="muted" style={{ fontSize: 13 }}>
            No exact match
          </span>
        )}
      </span>
      <span />
      <span className="rh-layers__name">Wording</span>
      <Bar value={wording} rules={rules} />
      <span className="rh-layers__val">{wording}%</span>
      <span className="rh-layers__name">Meaning</span>
      <Bar value={meaning} rules={rules} />
      <span className="rh-layers__val">{meaning}%</span>
    </div>
  )
}
