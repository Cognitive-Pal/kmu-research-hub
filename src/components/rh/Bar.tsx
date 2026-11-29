import { bandFor } from "@/domain/similarity-bands"
import { DEFAULT_BAND_RULES } from "./bands"
import { cx } from "./cx"
import type { BandRules } from "./bands"

/** A thin score bar coloured by band. Used inside LayerScores and MatchItem. */
export function Bar({
  value,
  rules = DEFAULT_BAND_RULES,
}: {
  value: number
  rules?: BandRules
}) {
  return (
    <span className={cx("rh-bar", `rh-bar--${bandFor(value, rules)}`)}>
      <i style={{ width: `${value}%` }} />
    </span>
  )
}
