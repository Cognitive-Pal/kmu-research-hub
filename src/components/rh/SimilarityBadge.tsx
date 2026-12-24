import { bandFor } from "@/domain/similarity-bands"
import { BAND_MARK, DEFAULT_BAND_RULES } from "./bands"
import { Icon } from "./Icon"
import { SkelFill } from "./Skeleton"
import { cx } from "./cx"
import type { BandRules } from "./bands"

export type SimilarityBadgeProps = {
  score: number
  rules?: BandRules
  className?: string
}

export function SimilarityBadge({
  score,
  rules = DEFAULT_BAND_RULES,
  className,
}: SimilarityBadgeProps) {
  const band = bandFor(score, rules)
  return (
    <SkelFill>
      <span className={cx("rh-simbadge", `rh-simbadge--${band}`, className)}>
        <Icon name={BAND_MARK[band].icon} />
        {score}%<span>{BAND_MARK[band].short}</span>
      </span>
    </SkelFill>
  )
}
