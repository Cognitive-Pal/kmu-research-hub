import {
  Icon,
  LayerScores,
  MatchItem,
  SAMPLE,
  SimilarityMeter,
  SkelText,
} from "@/components/rh"
import type { BandRules } from "@/components/rh"
import type { MatchView } from "@/domain/scoring"

export type ReportCheck = {
  overall: number
  matches: Array<MatchView>
  meaningSkipped: boolean
}

/**
 * The verdict, the layer scores of the closest record, and the closest past research.
 * The page decides the frame (a panel on the submit page, inline on a request).
 */
export function SimilarityReport({
  check,
  rules,
  explanation,
  showSupervisor,
}: {
  check: ReportCheck
  rules: BandRules
  explanation?: string
  showSupervisor?: boolean
}) {
  const top = check.matches[0]
  return (
    <div className="report">
      <SimilarityMeter
        score={check.overall}
        rules={rules}
        explanation={explanation}
      />
      {top ? (
        <LayerScores
          className="report__layers"
          exact={top.exact === 100}
          wording={top.wording}
          meaning={top.meaning}
          rules={rules}
        />
      ) : null}
      {check.meaningSkipped ? (
        <p className="report__note">
          <Icon name="info" />
          The meaning check could not run this time, so only the exact title and
          wording were compared. Check the title again to retry it.
        </p>
      ) : null}
      <div className="report__head">
        <h3>Closest past research</h3>
        <span>
          {check.matches.length
            ? `${check.matches.length} shown`
            : "None close"}
        </span>
      </div>
      {check.matches.length ? (
        <div className="report__matches">
          {check.matches.map((m) => (
            <MatchItem
              key={m.id}
              title={m.title}
              id={m.researchCode ?? "Archive record"}
              year={m.year ?? ""}
              program={[m.program, m.institute].filter(Boolean).join(" · ")}
              supervisor={
                showSupervisor ? (m.supervisor ?? undefined) : undefined
              }
              exact={m.exact === 100}
              wording={m.wording}
              meaning={m.meaning}
              rules={rules}
            />
          ))}
        </div>
      ) : null}
      <p className="report__note">
        <Icon name="info" />
        The score is the highest of three checks: exact title, wording and
        meaning.
      </p>
    </div>
  )
}

/** A score bar while it loads: the track, empty. */
const BarSkel = () => <span className="rh-bar" aria-hidden="true" />

/**
 * The report while it loads, drawn with the report's own blocks: the verdict box with its
 * score, verdict and explanation as text-shaped shimmer, the scale, the layer rows and the
 * closest matches. Every line keeps the size it has once loaded.
 */
export function SimilarityReportSkeleton({
  matches = 2,
  explanation = "No past research is close to this idea. You can send it to your supervisor.",
  showSupervisor,
}: {
  matches?: number
  explanation?: string
  showSupervisor?: boolean
}) {
  return (
    <div className="report report--skel">
      <div className="rh-meter report-skel__meter">
        <div className="rh-meter__head">
          <div className="rh-meter__fig">
            <SkelText>
              00<small>%</small>
            </SkelText>
          </div>
          <div className="rh-meter__txt">
            <div className="rh-meter__verdict">
              <SkelText>Looks original</SkelText>
            </div>
            <p className="rh-meter__expl">
              <SkelText>{explanation}</SkelText>
            </p>
          </div>
        </div>
        <div className="rh-scale" aria-hidden="true">
          <div className="rh-scale__track report-skel__track" />
          <div className="rh-scale__ticks">
            {[0, 50, 80, 100].map((t) => (
              <span key={t} style={{ left: `${t}%` }}>
                <SkelText>{t}</SkelText>
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="rh-layers report__layers">
        <span className="rh-layers__name">Exact title</span>
        <span>
          <SkelText>No exact match</SkelText>
        </span>
        <span />
        <span className="rh-layers__name">Wording</span>
        <BarSkel />
        <span className="rh-layers__val">
          <SkelText>00%</SkelText>
        </span>
        <span className="rh-layers__name">Meaning</span>
        <BarSkel />
        <span className="rh-layers__val">
          <SkelText>00%</SkelText>
        </span>
      </div>
      <div className="report__head">
        <h3>Closest past research</h3>
        <span>
          <SkelText>{matches} shown</SkelText>
        </span>
      </div>
      <div className="report__matches">
        {Array.from({ length: matches }, (_, i) => (
          <div className="rh-match" key={i}>
            <div className="rh-match__main">
              <span className="rh-match__title">
                <SkelText>{SAMPLE.title}</SkelText>
              </span>
              <span className="rh-match__meta">
                <SkelText>{SAMPLE.researchId}</SkelText>
                <SkelText>2021</SkelText>
                <SkelText>DPT · IPMR</SkelText>
                {showSupervisor ? (
                  <SkelText>{SAMPLE.supervisor}</SkelText>
                ) : null}
              </span>
              <span className="rh-match__layers">
                <span className="rh-match__layer">
                  Wording
                  <BarSkel />
                  <b>
                    <SkelText>00%</SkelText>
                  </b>
                </span>
                <span className="rh-match__layer">
                  Meaning
                  <BarSkel />
                  <b>
                    <SkelText>00%</SkelText>
                  </b>
                </span>
              </span>
            </div>
            <div className="rh-match__score">
              <span className="rh-match__pct">
                <SkelText>00%</SkelText>
              </span>
              <span className="rh-match__band">
                <SkelText>Original</SkelText>
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="report__note">
        <Icon name="info" />
        The score is the highest of three checks: exact title, wording and
        meaning.
      </p>
    </div>
  )
}
