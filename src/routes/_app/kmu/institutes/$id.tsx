import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Icon, Panel } from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { PROGRAM_LEVEL_LABELS, formatMobile } from "@/domain/students"
import { ReviewDecision } from "@/features/institutes/review-decision"
import { StageChip } from "@/features/institutes/stage-chip"
import { SuspendActions } from "@/features/institutes/suspend-actions"
import { requestDetailsQuery } from "@/features/institutes/institutes.queries"
import type { RequestDetails } from "@/features/institutes/institutes.queries"

export const Route = createFileRoute("/_app/kmu/institutes/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(requestDetailsQuery(params.id)),
  head: () => ({ meta: [{ title: "Institute · Research Hub" }] }),
  component: InstituteReview,
})

function InstituteReview() {
  const { id } = Route.useParams()
  const { data } = useSuspenseQuery(requestDetailsQuery(id))
  const { institute: inst, request: d, checks, letter } = data
  const isRequest = inst.stage === "requested"
  const sub = [
    inst.requestRef && `Request ${inst.requestRef}`,
    `${isRequest ? "sent" : "added"} ${formatListDate(inst.createdAt)}`,
    d.focal && isRequest && `by ${d.focal.name}`,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>{inst.name}</h1>
          <p>{sub}</p>
        </div>
        <StageChip stage={inst.stage} />
      </div>
      <div className="two-col">
        <div className="stack">
          <Panel title="Institute">
            <dl className="dl2">
              <dt>Short code</dt>
              <dd>
                <span className="code">{inst.code}</span>
              </dd>
              <dt>Status</dt>
              <dd>
                {inst.status === "constituent" ? "Constituent" : "Affiliated"}
                {d.affiliationNumber
                  ? ` · notification ${d.affiliationNumber}`
                  : ""}
              </dd>
              <dt>City</dt>
              <dd>{inst.city}</dd>
              {d.head && (
                <>
                  <dt>Head</dt>
                  <dd>
                    {d.head.name}, {d.head.designation}
                  </dd>
                </>
              )}
              {d.focal && (
                <>
                  <dt>Focal person</dt>
                  <dd>
                    {d.focal.name} · {d.focal.email} ·{" "}
                    {formatMobile(d.focal.mobile)}
                  </dd>
                </>
              )}
              {d.programs?.length ? (
                <>
                  <dt>Programs</dt>
                  <dd>
                    {d.programs
                      .map(
                        (p) =>
                          `${p.name} (${p.code}, ${PROGRAM_LEVEL_LABELS[p.level].toLowerCase()})`
                      )
                      .join(", ")}
                  </dd>
                </>
              ) : null}
              {d.reviewNote && (
                <>
                  <dt>KMU's note</dt>
                  <dd>{d.reviewNote}</dd>
                </>
              )}
            </dl>
          </Panel>
          {letter && (
            <div className="file">
              <span className="file__ic">PDF</span>
              <div>
                <b>{letter.name}</b>
                <span>Authorisation letter</span>
              </div>
              {letter.url && (
                <Button size="sm" icon="eye" href={letter.url}>
                  Open
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="stack">
          {isRequest ? (
            <>
              <Panel title="Checks">
                <ul className="checks">
                  {checks.map((c) => (
                    <li key={c.key}>
                      <Icon
                        name={c.ok ? "check-circle" : "alert"}
                        className={c.ok ? "ok" : "warn"}
                      />
                      <div>
                        {CHECK_TITLE[c.key]}
                        <small>{c.note}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
              <ReviewDecision
                id={inst.id}
                focalName={d.focal?.name ?? "the focal person"}
                awaitingChanges={data.awaitingChanges}
              />
            </>
          ) : (
            <div className="decide">
              <SuspendActions
                id={inst.id}
                code={inst.code}
                stage={inst.stage}
              />
            </div>
          )}
        </div>
      </div>
    </>
  )
}

const CHECK_TITLE: Record<RequestDetails["checks"][number]["key"], string> = {
  code_free: "Short code is unique",
  name_unique: "No institute with the same name",
  letter_attached: "Authorisation letter attached",
  affiliation_format: "Affiliation number needs a look",
  focal_email_free: "Focal person is new to Research Hub",
}
