import { BAND_LABEL, bandFor } from "@/domain/similarity-bands"
import { BAND_MARK, DEFAULT_BAND_RULES } from "./bands"
import { Icon } from "./Icon"
import { SkelText } from "./Skeleton"
import { cx } from "./cx"
import type { Band } from "@/domain/similarity-bands"
import type { BandRules } from "./bands"

const EXPLAIN: Record<Band, string> = {
  original:
    "No past research is close to this idea. You can send it to your supervisor.",
  review:
    "Similar research exists. Read the matches below and make clear how your study is different. You can still submit.",
  blocked:
    "This idea is very close to research KMU already has. You need your supervisor's permission to continue, for example if you study a different population or method.",
}

export type SimilarityMeterProps = {
  score: number
  verdict?: string
  explanation?: string
  compact?: boolean
  plain?: boolean
  rules?: BandRules
  className?: string
}

export function SimilarityMeter({
  score: raw,
  verdict,
  explanation,
  compact,
  plain,
  rules = DEFAULT_BAND_RULES,
  className,
}: SimilarityMeterProps) {
  const score = Math.max(0, Math.min(100, raw))
  const band = bandFor(score, rules)
  const { warnAt, blockAt } = rules
  return (
    <div
      className={cx(
        "rh-meter",
        `rh-meter--${band}`,
        plain && "rh-meter--plain",
        className
      )}
      role="group"
      aria-label={`Similarity ${score} percent, ${BAND_LABEL[band]}`}
    >
      <div className="rh-meter__head">
        <div className="rh-meter__fig">
          <SkelText>
            {score}
            <small>%</small>
          </SkelText>
        </div>
        <div className="rh-meter__txt">
          <div className="rh-meter__verdict">
            <SkelText>
              <Icon name={BAND_MARK[band].icon} />
              {verdict ??
                (band === "blocked"
                  ? "Blocked: very similar research exists"
                  : BAND_LABEL[band])}
            </SkelText>
          </div>
          {compact ? null : (
            <p className="rh-meter__expl">
              <SkelText>{explanation ?? EXPLAIN[band]}</SkelText>
            </p>
          )}
        </div>
      </div>
      <div className="rh-scale" aria-hidden="true">
        <div
          className="rh-scale__track"
          style={{
            gridTemplateColumns: `${warnAt}fr ${blockAt - warnAt}fr ${100 - blockAt}fr`,
          }}
        >
          <span className="rh-scale__zone rh-scale__zone--original" />
          <span className="rh-scale__zone rh-scale__zone--review" />
          <span className="rh-scale__zone rh-scale__zone--blocked" />
        </div>
        <span className="rh-scale__needle" style={{ left: `${score}%` }} />
        <div className="rh-scale__ticks">
          {[0, warnAt, blockAt, 100].map((t) => (
            <span key={t} style={{ left: `${t}%` }}>
              <SkelText>{t}</SkelText>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
