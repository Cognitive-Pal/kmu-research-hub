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

const sampleMatch = (id: string): MatchView => ({
  id,
  title: SAMPLE.title,
  researchCode: SAMPLE.researchId,
  year: 2021,
  program: SAMPLE.program,
  institute: "IPMR",
  supervisor: SAMPLE.supervisor,
  exact: 0,
  wording: 24,
  meaning: 31,
  score: 31,
})

/** A usual report, for a skeleton: an original idea with its closest past research. */
export const sampleCheck = (matches = 2): ReportCheck => ({
  overall: 31,
  matches: Array.from({ length: matches }, (_, i) =>
    sampleMatch(`sample-${i}`)
  ),
  meaningSkipped: false,
})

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
          <SkelText>
            {check.matches.length
              ? `${check.matches.length} shown`
              : "None close"}
          </SkelText>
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
