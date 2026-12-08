import { Person, PersonSkeleton, SAMPLE, SkelText } from "@/components/rh"
import {
  SimilarityReport,
  SimilarityReportSkeleton,
} from "@/components/app/similarity-report"
import type { ReactNode } from "react"
import type { BandRules } from "@/components/rh"
import type { CaseFile } from "./supervision.queries"
import type { Band } from "@/domain/similarity-bands"

/** The meter speaks to the supervisor here, not to the student. */
export const FOR_SUPERVISOR: Record<Band, string> = {
  original: "No past research is close to this idea.",
  review:
    "Similar research exists. Compare the matches below and check what this study adds.",
  blocked:
    "This idea is very close to research KMU already has. Approving it needs your explicit permission and a reason.",
}

/** Who asks, what they propose, and how close it is to past research. */
export function CaseSummary({
  file,
  sub,
  badge,
  rules,
}: {
  file: CaseFile
  sub: string
  badge?: ReactNode
  rules: BandRules
}) {
  const s = file.student
  return (
    <>
      <div className="sv-who">
        <Person name={s.name} size="lg" sub={sub} />
        {badge}
      </div>
      <dl className="sv-facts">
        <div>
          <dt>Program</dt>
          <dd>{s.programCode ?? s.program ?? "Not given"}</dd>
        </div>
        <div>
          <dt>Semester</dt>
          <dd>{s.semester ?? "Not given"}</dd>
        </div>
        <div>
          <dt>Enrollment</dt>
          <dd className="rh-mono">{s.enrollmentNo ?? "Not given"}</dd>
        </div>
        <div>
          <dt>Keywords</dt>
          <dd>{file.research.keywords.join(", ")}</dd>
        </div>
      </dl>
      <p className="sv-title">{file.research.title}</p>
      <p className="sv-abs">{file.research.abstract}</p>
      {file.check ? (
        <SimilarityReport
          check={file.check}
          rules={rules}
          explanation={FOR_SUPERVISOR[file.check.band]}
          showSupervisor
        />
      ) : null}
    </>
  )
}

/** The case while it loads: the same parts, with sample text of usual length. */
export function CaseSummarySkeleton({
  sub = `Requested ${SAMPLE.date}`,
  badge,
}: {
  sub?: string
  badge?: ReactNode
}) {
  const facts = [
    ["Program", SAMPLE.program],
    ["Semester", "9"],
    ["Enrollment", SAMPLE.enrollment],
    ["Keywords", "low back pain, nurses"],
  ]
  return (
    <>
      <div className="sv-who">
        <PersonSkeleton name={SAMPLE.student} size="lg" sub={sub} />
        {badge}
      </div>
      <dl className="sv-facts">
        {facts.map(([label, sample]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={label === "Enrollment" ? "rh-mono" : undefined}>
              <SkelText>{sample}</SkelText>
            </dd>
          </div>
        ))}
      </dl>
      <p className="sv-title">
        <SkelText>{SAMPLE.title}</SkelText>
      </p>
      <p className="sv-abs">
        <SkelText>{SAMPLE.abstract}</SkelText>
      </p>
      <SimilarityReportSkeleton
        explanation={FOR_SUPERVISOR.review}
        showSupervisor
      />
    </>
  )
}
