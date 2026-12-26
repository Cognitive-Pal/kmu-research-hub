import { Person, SkelText } from "@/components/rh"
import { SimilarityReport } from "@/components/app/similarity-report"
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
          <dd>
            <SkelText>{s.programCode ?? s.program ?? "Not given"}</SkelText>
          </dd>
        </div>
        <div>
          <dt>Semester</dt>
          <dd>
            <SkelText>{s.semester ?? "Not given"}</SkelText>
          </dd>
        </div>
        <div>
          <dt>Enrollment</dt>
          <dd className="rh-mono">
            <SkelText>{s.enrollmentNo ?? "Not given"}</SkelText>
          </dd>
        </div>
        <div>
          <dt>Keywords</dt>
          <dd>
            <SkelText>
              {file.research.keywords.join(", ") || "Not given"}
            </SkelText>
          </dd>
        </div>
      </dl>
      <p className="sv-title">
        <SkelText>{file.research.title}</SkelText>
      </p>
      <p className="sv-abs">
        <SkelText>{file.research.abstract || "No abstract given."}</SkelText>
      </p>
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
