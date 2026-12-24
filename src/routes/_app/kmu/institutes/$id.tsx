import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { Button, Icon, Panel, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { formatListDate } from "@/domain/dates"
import { PROGRAM_LEVEL_LABELS, formatMobile } from "@/domain/students"
import { InstituteAdmins } from "@/features/institutes/institute-admins"
import { EditInstituteDialog } from "@/features/institutes/edit-institute-dialog"
import { ReviewDecision } from "@/features/institutes/review-decision"
import { StageChip } from "@/features/institutes/stage-chip"
import { SuspendActions } from "@/features/institutes/suspend-actions"
import {
  institutesKeys,
  requestDetailsQuery,
} from "@/features/institutes/institutes.queries"
import type {
  InstitutesList,
  RequestDetails,
} from "@/features/institutes/institutes.queries"

export const Route = createFileRoute("/_app/kmu/institutes/$id")({
  staticData: { crumbs: ["Institutes", "Institute"] },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(requestDetailsQuery(params.id)),
  head: () => ({ meta: [{ title: "Institute · Research Hub" }] }),
  component: InstituteReview,
  pendingComponent: InstituteReviewPending,
})

/** What the institutes list already knows about this institute, if it was loaded. */
function useListedInstitute(id: string) {
  return useQueryClient()
    .getQueriesData<InstitutesList>({ queryKey: institutesKeys.all })
    .flatMap(([, list]) => list?.institutes ?? [])
    .find((r) => r.id === id)
}

/** A live institute, the usual case, with what the institutes list already showed. */
function InstituteReviewPending() {
  const { id } = Route.useParams()
  const row = useListedInstitute(id)
  const sample: RequestDetails = {
    institute: {
      id,
      name: row?.name ?? "Institute of Physical Medicine and Rehabilitation",
      code: row?.code ?? "IPMR",
      status: row?.status ?? "constituent",
      city: row?.city ?? "Peshawar",
      stage: row?.stage ?? "live",
      requestRef: row?.requestRef ?? null,
      createdAt: row?.createdAt ?? new Date(2026, 10, 24),
    },
    request: {
      focal: {
        name: "Asma Naz",
        email: "research@ipmr.edu.pk",
        mobile: "03001234567",
      },
    },
    admins: [
      {
        userId: "sample",
        name: "Asma Naz",
        email: "research@ipmr.edu.pk",
        joined: true,
      },
    ],
    awaitingChanges: false,
    checks: Object.keys(CHECK_TITLE).map((key) => ({
      key: key as RequestDetails["checks"][number]["key"],
      ok: true,
      note: "No other institute uses it.",
    })),
    letter: null,
  }
  return (
    <PendingPage>
      <InstituteReviewView data={sample} />
    </PendingPage>
  )
}

function InstituteReview() {
  const { id } = Route.useParams()
  const { data } = useSuspenseQuery(requestDetailsQuery(id))
  return <InstituteReviewView data={data} />
}

function InstituteReviewView({ data }: { data: RequestDetails }) {
  const { institute: inst, request: d, checks, letter } = data
  const isRequest = inst.stage === "requested"
  const [editing, setEditing] = useState(false)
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
          <h1>
            <SkelText>{inst.name}</SkelText>
          </h1>
          <p>
            <SkelText>{sub}</SkelText>
          </p>
        </div>
        <div className="head-actions">
          <StageChip stage={inst.stage} />
          {isRequest ? null : (
            <Button icon="edit" onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
        </div>
      </div>
      {isRequest ? null : (
        <EditInstituteDialog
          key={`${inst.code}-${data.admins[0]?.email ?? ""}`}
          institute={inst}
          admin={data.admins[0]}
          open={editing}
          onOpenChange={setEditing}
        />
      )}
      <div className="two-col">
        <div className="stack">
          <Panel title="Institute">
            <dl className="dl2">
              <dt>Short code</dt>
              <dd>
                <span className="code">
                  <SkelText>{inst.code}</SkelText>
                </span>
              </dd>
              <dt>Status</dt>
              <dd>
                <SkelText>
                  {inst.status === "constituent" ? "Constituent" : "Affiliated"}
                  {d.affiliationNumber
                    ? ` · notification ${d.affiliationNumber}`
                    : ""}
                </SkelText>
              </dd>
              <dt>City</dt>
              <dd>
                <SkelText>{inst.city}</SkelText>
              </dd>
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
                    <SkelText>
                      {d.focal.name} · {d.focal.email} ·{" "}
                      {formatMobile(d.focal.mobile)}
                    </SkelText>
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
                        <small>
                          <SkelText>{c.note}</SkelText>
                        </small>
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
            <>
              <InstituteAdmins
                admins={data.admins}
                onAdd={() => setEditing(true)}
              />
              <SuspendActions
                id={inst.id}
                code={inst.code}
                stage={inst.stage}
              />
            </>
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
