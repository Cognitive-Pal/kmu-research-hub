import { Link } from "@tanstack/react-router"
import { bandFor } from "@/domain/similarity-bands"
import { BAND_MARK, DEFAULT_BAND_RULES } from "./bands"
import { Bar } from "./Bar"
import { ResearchId } from "./ResearchId"
import { SkelFill, SkelText } from "./Skeleton"
import { cx } from "./cx"
import type { LinkOptions } from "@tanstack/react-router"
import type { BandRules } from "./bands"

export type MatchItemProps = {
  title: string
  id: string
  year: number | string
  program: string
  supervisor?: string
  wording: number
  meaning: number
  exact?: boolean
  /** Opens the record; without it the match is plain text. */
  link?: LinkOptions
  hideLayers?: boolean
  rules?: BandRules
  className?: string
}

export function MatchItem({
  title,
  id,
  year,
  program,
  supervisor,
  wording,
  meaning,
  exact,
  link,
  hideLayers,
  rules = DEFAULT_BAND_RULES,
  className,
}: MatchItemProps) {
  const overall = exact ? 100 : Math.max(wording, meaning)
  const band = bandFor(overall, rules)
  const cls = cx("rh-match", `rh-match--${band}`, className)
  const body = (
    <>
      <div className="rh-match__main">
        <span className="rh-match__title">
          <SkelText>{title}</SkelText>
        </span>
        <span className="rh-match__meta">
          <ResearchId value={id} plain />
          <span>
            <SkelText>{year}</SkelText>
          </span>
          <span>
            <SkelText>{program}</SkelText>
          </span>
          {supervisor ? (
            <span>
              <SkelText>{supervisor}</SkelText>
            </span>
          ) : null}
        </span>
        {hideLayers ? null : (
          <span className="rh-match__layers">
            <span className="rh-match__layer">
              Wording
              <Bar value={wording} rules={rules} />
              <b>
                <SkelText>{wording}%</SkelText>
              </b>
            </span>
            <span className="rh-match__layer">
              Meaning
              <Bar value={meaning} rules={rules} />
              <b>
                <SkelText>{meaning}%</SkelText>
              </b>
            </span>
          </span>
        )}
      </div>
      <div className="rh-match__score">
        <span className="rh-match__pct">
          <SkelText>{overall}%</SkelText>
        </span>
        <span className="rh-match__band">
          <SkelText>{BAND_MARK[band].short}</SkelText>
        </span>
      </div>
    </>
  )
  return link ? (
    <Link {...link} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
