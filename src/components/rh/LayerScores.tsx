import { Bar } from "./Bar"
import { SkelFill, SkelText } from "./Skeleton"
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
          <SkelFill>
            <StatusBadge status="rejected">Same title</StatusBadge>
          </SkelFill>
        ) : (
          <span className="muted" style={{ fontSize: 13 }}>
            <SkelText>No exact match</SkelText>
          </span>
        )}
      </span>
      <span />
      <span className="rh-layers__name">Wording</span>
      <Bar value={wording} rules={rules} />
      <span className="rh-layers__val">
        <SkelText>{wording}%</SkelText>
      </span>
      <span className="rh-layers__name">Meaning</span>
      <Bar value={meaning} rules={rules} />
      <span className="rh-layers__val">
        <SkelText>{meaning}%</SkelText>
      </span>
    </div>
  )
}
