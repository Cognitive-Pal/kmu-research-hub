import { createFileRoute } from "@tanstack/react-router"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Notice, Panel, ResearchId } from "@/components/rh"
import { SimilarityReport } from "@/components/app/similarity-report"
import { formatListDate } from "@/domain/dates"
import { eventLine } from "@/domain/research-events"
import { ResearchEditor } from "@/features/research/research-editor"
import { ResearchJourney } from "@/features/research/research-journey"
import { useWithdrawRequest } from "@/features/research/research.mutations"
import {
  newResearchOptionsQuery,
  researchViewQuery,
} from "@/features/research/research.queries"
import { StageBadge } from "@/features/research/stage-badge"
import { isAppError } from "@/lib/app-error"
import type { ResearchView } from "@/features/research/research.queries"

export const Route = createFileRoute("/_app/_student/research/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(researchViewQuery(params.id)),
  head: () => ({ meta: [{ title: "My research · Research Hub" }] }),
  component: ResearchPage,
})

function ResearchPage() {
  const { id } = Route.useParams()
  const { data: view } = useSuspenseQuery(researchViewQuery(id))
  const r = view.research
  const editable = r.stage === "draft" || r.stage === "revision"
  const { data: options } = useQuery({
    ...newResearchOptionsQuery,
    enabled: editable,
  })

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>{editable ? "Your research idea" : "My research"}</h1>
          <p>Started {formatListDate(r.createdAt)}.</p>
        </div>
        <StageBadge stage={r.stage} />
      </div>
      {editable ? (
        options ? (
          <ResearchEditor
            key={`${r.id}-${r.stage}`}
            mode={r.stage === "revision" ? "revision" : "draft"}
            view={view}
            supervisors={options.supervisors}
            rules={view.rules}
          />
        ) : null
      ) : (
        <Status view={view} />
      )}
      <History view={view} />
    </>
  )
}

function Status({ view }: { view: ResearchView }) {
  const r = view.research
  return (
    <div className="rs-grid">
      <Panel>
        <div className="rs-main">
          <p className="rs-title">{r.title}</p>
          {r.researchCode ? (
            <ResearchId value={r.researchCode} size="lg" copyable />
          ) : null}
          <StageNotice view={view} />
          <ResearchJourney view={view} />
          <div>
            <h2 className="rs-h">Abstract</h2>
            <p className="rs-abs">{r.abstract}</p>
            <p className="rs-kw">{r.keywords.join(" · ")}</p>
          </div>
        </div>
      </Panel>
      {view.check ? (
        <Panel className="sub-check" flush title="Similarity check">
          <SimilarityReport check={view.check} rules={view.rules} />
        </Panel>
      ) : null}
    </div>
  )
}

function StageNotice({ view }: { view: ResearchView }) {
  const r = view.research
  if (r.stage === "awaiting_supervisor" && view.pending)
    return <Waiting view={view} />
  if (r.stage === "accepted")
    return (
      <Notice
        tone="info"
        title={`${view.supervisorName} accepted your request`}
      >
        Your supervisor reviews the title next. You get an email when they
        decide.
      </Notice>
    )
  if (r.stage === "title_approved")
    return (
      <Notice tone="success" title="Your title is approved">
        Your Research ID is permanent. Use it on your synopsis and thesis.
      </Notice>
    )
  if (r.stage === "rejected")
    return (
      <Notice
        tone="blocked"
        title={`${view.supervisorName ?? "Your supervisor"} did not approve this title`}
        action={
          <Button size="sm" link={{ to: "/research/new" }}>
            Start a new idea
          </Button>
        }
      >
        {r.rejectNote}
      </Notice>
    )
  return null
}

function Waiting({ view }: { view: ResearchView }) {
  const withdraw = useWithdrawRequest()
  const [error, setError] = useState<string | null>(null)
  const pending = view.pending!
  return (
    <Notice
      tone="info"
      title={`Waiting for ${pending.supervisorName}`}
      action={
        <Button
          size="sm"
          loading={withdraw.isPending}
          onClick={() =>
            withdraw
              .mutateAsync({ researchId: view.research.id })
              .catch((e: unknown) =>
                setError(isAppError(e) ? e.message : "Something went wrong.")
              )
          }
        >
          Withdraw request
        </Button>
      }
    >
      Sent {formatListDate(pending.since)}. Your supervisor confirms you are
      their student, then accepts or declines.
      {error ? ` ${error}` : null}
    </Notice>
  )
}

function History({ view }: { view: ResearchView }) {
  if (!view.events.length) return null
  return (
    <Panel title="History">
      <ol className="rs-history">
        {[...view.events].reverse().map((e) => (
          <li key={e.id}>
            <span>{eventLine(e)}</span>
            <time>{formatListDate(e.at)}</time>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
