import { useQueryClient } from "@tanstack/react-query"
import {
  Notice,
  Panel,
  ResearchId,
  SAMPLE,
  SkelFill,
  SkelText,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { SimilarityReportSkeleton } from "@/components/app/similarity-report"
import { TimelinePanelSkeleton } from "@/features/comments/timeline-panel"
import { ResearchEditorSkeleton } from "./research-editor"
import { ResearchJourneySkeleton } from "./research-journey"
import { myResearchQuery } from "./research.queries"
import { StageBadge } from "./stage-badge"
import { SupervisorPeopleSkeleton } from "./supervisor-people"
import type { ReactNode } from "react"

export const RESEARCH_NOTIFY = "Your team and supervisors are notified."

/** The heading of a student's research page. */
export function ResearchPageHead({
  editable,
  started,
  badge,
}: {
  editable: boolean
  started?: string
  badge: ReactNode
}) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>{editable ? "Your research idea" : "My research"}</h1>
        <p>Started {started ?? <SkelText>{SAMPLE.date}</SkelText>}.</p>
      </div>
      {badge}
    </div>
  )
}

/**
 * A student's research page while it loads. The home page may already know the research
 * (and whether it is still a draft); without an id, the student's own research is assumed.
 */
export function ResearchPageSkeleton({ id }: { id?: string }) {
  const mine = useQueryClient().getQueryData(myResearchQuery.queryKey)
  const known =
    mine?.research && (!id || mine.research.id === id)
      ? mine.research
      : undefined
  const editable =
    !!mine?.canEdit && (known?.stage === "draft" || known?.stage === "revision")
  return (
    <PendingPage>
      <ResearchPageHead
        editable={editable}
        badge={
          <SkelFill>
            <StageBadge stage={known?.stage ?? "title_approved"} />
          </SkelFill>
        }
      />
      {editable ? (
        <ResearchEditorSkeleton mode="draft" />
      ) : (
        <div className="rs-grid">
          <Panel>
            <div className="rs-main">
              <p className="rs-title">
                <SkelText>{known?.title ?? SAMPLE.title}</SkelText>
              </p>
              {!known || known.researchCode ? (
                <SkelFill>
                  <ResearchId value={SAMPLE.researchId} size="lg" copyable />
                </SkelFill>
              ) : null}
              <SkelFill block>
                <Notice tone="success" title="Your title is approved">
                  Your Research ID is permanent. Use it on your synopsis and
                  thesis.
                </Notice>
              </SkelFill>
              <ResearchJourneySkeleton />
              <SupervisorPeopleSkeleton />
              <div>
                <h2 className="rs-h">Abstract</h2>
                <p className="rs-abs">
                  <SkelText>{SAMPLE.abstract}</SkelText>
                </p>
                <p className="rs-kw">
                  <SkelText>low back pain · nurses · core stability</SkelText>
                </p>
              </div>
            </div>
          </Panel>
          <Panel className="sub-check" flush title="Similarity check">
            <SimilarityReportSkeleton matches={1} />
          </Panel>
        </div>
      )}
      <TimelinePanelSkeleton canComment notifyNote={RESEARCH_NOTIFY} />
    </PendingPage>
  )
}
