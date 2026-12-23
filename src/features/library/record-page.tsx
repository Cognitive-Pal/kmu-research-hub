import { Link, useLocation } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  EmptyState,
  Icon,
  MetaList,
  Notice,
  Person,
  PersonSkeleton,
  ResearchId,
  SAMPLE,
  SkelFill,
  SkelText,
  StatusBadge,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { formatRecordDate } from "@/domain/dates"
import { sessionQuery } from "@/features/auth/auth.queries"
import { isAppError } from "@/lib/app-error"
import { LibraryHeader } from "./library-header"
import { usePdfDownload } from "./library.mutations"
import { recordLink } from "./record-link"
import { libraryKeys } from "./library.queries"
import type { ReactNode } from "react"
import type { LibraryRecord, LibraryResult } from "./library.queries"

const KB = 1024
const MB = KB * KB
/** "3.1 MB", or KB under a megabyte, since size matters on mobile data. */
function pdfSize(bytes: number | null) {
  if (!bytes) return ""
  return bytes < MB
    ? ` · ${Math.max(1, Math.round(bytes / KB))} KB`
    : ` · ${(bytes / MB).toFixed(1)} MB`
}

export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="pub">
      <LibraryHeader />
      <main>{children}</main>
    </div>
  )
}

/** The students who wrote it: the lead and co-authors of submitted research, or the archive's names. */
function studentRows(r: LibraryRecord) {
  if (!r.authors.length) return []
  if (!r.leadAuthor)
    return [
      {
        label: r.authors.length === 1 ? "Student" : "Students",
        value: r.authors.join(", "),
      },
    ]
  const coAuthors = r.authors.slice(1)
  return [
    { label: "Lead student", value: r.leadAuthor },
    ...(coAuthors.length
      ? [
          {
            label: coAuthors.length === 1 ? "Co-author" : "Co-authors",
            value: coAuthors.join(", "),
          },
        ]
      : []),
  ]
}

/** One public record: submitted research (verified once approved) or an archive record. */
export function RecordPage({ record: r }: { record: LibraryRecord }) {
  const archived = r.source === "archive"
  const people = r.authors.join(", ")
  const supervisors = [r.supervisor, r.coSupervisor].flatMap((p) =>
    p ? [p.name] : []
  )
  return (
    <PublicFrame>
      <div className="rec">
        <nav className="rh-crumbs" aria-label="Breadcrumb">
          <Link to="/library">Library</Link>
          <Icon name="chevron-right" />
          <Link to="/library" search={{ institute: [r.institute.code] }}>
            {r.institute.code}
          </Link>
          {r.program ? (
            <>
              <Icon name="chevron-right" />
              <b>{r.program}</b>
            </>
          ) : null}
        </nav>
        <div className="rec-grid">
          <article className="rec-main">
            <div className="rec-kicker">
              {r.verified ? (
                <StatusBadge status="verified" />
              ) : (
                <StatusBadge status="pending">Unverified</StatusBadge>
              )}
              {archived ? (
                <span className="rh-tag rh-tag--static">
                  <Icon name="library" />
                  From the archive
                </span>
              ) : r.verified ? (
                <StatusBadge
                  status={r.stage === "completed" ? "completed" : "approved"}
                />
              ) : (
                <span>Waiting for a supervisor to approve the title</span>
              )}
              {r.approvedAt ? (
                <span>Approved {formatRecordDate(r.approvedAt)}</span>
              ) : r.year ? (
                <span className="tnum">{r.year}</span>
              ) : null}
            </div>
            <h1 className="rec-title">{r.title}</h1>
            {people || supervisors.length ? (
              <p className="rec-people">
                {people}
                {supervisors.length ? (
                  <span>{people ? " · " : ""}Supervised by </span>
                ) : null}
                {supervisors.join(" and ")}
              </p>
            ) : null}
            {r.keywords.length ? (
              <div className="rec-kw">
                {r.keywords.map((k) => (
                  <Link
                    key={k}
                    to="/library"
                    search={{ q: k }}
                    className="rh-tag rh-tag--static"
                  >
                    {k}
                  </Link>
                ))}
              </div>
            ) : null}
            {r.abstract ? (
              <>
                <h2 className="rec-h">Abstract</h2>
                <div className="rec-abs">
                  {r.abstract.split(/\n{2,}/).map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </>
            ) : null}
            <ThesisPdf record={r} />
            <p className="rec-check">
              Thinking of a similar topic?{" "}
              <Link to="/test-a-title" search={{ title: r.title }}>
                Check a similar idea
              </Link>
            </p>
          </article>
          <aside className="rec-side">
            {r.researchCode ? (
              <ResearchId value={r.researchCode} size="lg" />
            ) : null}
            <MetaList
              stacked
              items={[
                ...studentRows(r),
                ...(r.program ? [{ label: "Program", value: r.program }] : []),
                {
                  label: "Institute",
                  value: `${r.institute.name}, ${r.institute.city}`,
                },
                ...(r.year
                  ? [
                      {
                        label: "Year",
                        value: <span className="tnum">{r.year}</span>,
                      },
                    ]
                  : []),
                ...[r.supervisor, r.coSupervisor].flatMap((p, i) =>
                  p
                    ? [
                        {
                          label: i ? "Co-supervisor" : "Supervisor",
                          value: (
                            <Person
                              name={p.name}
                              sub={p.designation ?? undefined}
                            />
                          ),
                        },
                      ]
                    : []
                ),
              ]}
            />
            <Citation text={r.citation} />
          </aside>
        </div>
        {r.related.length ? (
          <section className="rec-related">
            <h2 className="rh-panel__title">Related research</h2>
            <ul>
              {r.related.map((x) => (
                <li key={x.id}>
                  <Link {...recordLink(x)}>{x.title}</Link>
                  <span className="rh-match__meta">
                    {x.researchCode ? (
                      <ResearchId value={x.researchCode} plain />
                    ) : null}
                    {x.year ? <span className="tnum">{x.year}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </PublicFrame>
  )
}

function ThesisPdf({ record: r }: { record: LibraryRecord }) {
  const location = useLocation()
  const { data: session } = useQuery(sessionQuery)
  const download = usePdfDownload()
  if (!r.pdf.available)
    return (
      <Notice tone="info" icon="file" title="No thesis PDF yet">
        The full thesis has not been added to Research Hub.
      </Notice>
    )
  const size = `PDF${pdfSize(r.pdf.sizeBytes)}`
  if (r.pdf.canDownload)
    return (
      <Notice
        tone="info"
        icon="file"
        title="Full thesis"
        action={
          <Button
            variant="primary"
            size="sm"
            icon="download"
            loading={download.isPending}
            onClick={() => download.mutate(r.id)}
          >
            Download thesis PDF
          </Button>
        }
      >
        {size}
        {download.error ? (
          <span className="rec-err" role="alert">
            {isAppError(download.error)
              ? download.error.message
              : "The download did not start. Try again."}
          </span>
        ) : null}
      </Notice>
    )
  return (
    <Notice
      tone="info"
      icon="lock"
      title="The full thesis is available to KMU students and staff"
      action={
        session ? null : (
          <Button
            variant="primary"
            size="sm"
            link={{ to: "/sign-in", search: { next: location.href } }}
          >
            Sign in to download the full thesis
          </Button>
        )
      }
    >
      {size}
    </Notice>
  )
}

function Citation({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="rec-cite">
      <b>Cite this thesis</b>
      <p>{text}</p>
      <Button
        size="sm"
        variant="quiet"
        icon={copied ? "check" : "copy"}
        onClick={() =>
          void navigator.clipboard
            .writeText(text)
            .then(() => setCopied(true))
            .catch(() => undefined)
        }
      >
        {copied ? "Copied" : "Copy citation"}
      </Button>
    </div>
  )
}

/** Shown when a record id or Research ID is not in the library. */
/** What a library result list already knows about a record, if one was loaded. */
function useListedRecord(match: { code?: string; id?: string }) {
  return useQueryClient()
    .getQueriesData<LibraryResult>({ queryKey: libraryKeys.all })
    .flatMap(([, data]) => data?.results ?? [])
    .find((r) =>
      match.code ? r.researchCode === match.code : r.id === match.id
    )
}

/** A record while it loads, filled in with what the library list already showed. */
export function RecordPageSkeleton(match: { code?: string; id?: string }) {
  const known = useListedRecord(match)
  const archived = !match.code
  const text = (value: string | null | undefined, sample: string) =>
    value ?? <SkelText>{sample}</SkelText>
  return (
    <PublicFrame>
      <PendingPage>
        <div className="rec">
          <nav className="rh-crumbs" aria-label="Breadcrumb">
            <Link to="/library">Library</Link>
            <Icon name="chevron-right" />
            <span>{text(known?.institute, "IPMR")}</span>
            <Icon name="chevron-right" />
            <b>
              <SkelText>Doctor of Physical Therapy</SkelText>
            </b>
          </nav>
          <div className="rec-grid">
            <article className="rec-main">
              <div className="rec-kicker">
                <SkelFill>
                  {archived ? (
                    <span className="rh-tag rh-tag--static">
                      <Icon name="library" />
                      From the archive
                    </span>
                  ) : (
                    <StatusBadge status="approved" />
                  )}
                </SkelFill>
                <span>
                  <SkelText>Approved {SAMPLE.date}</SkelText>
                </span>
              </div>
              <h1 className="rec-title">{text(known?.title, SAMPLE.title)}</h1>
              <p className="rec-people">
                <SkelText>
                  {known?.students || SAMPLE.student} · Supervised by{" "}
                  {known?.supervisor ?? SAMPLE.supervisor}
                </SkelText>
              </p>
              {archived ? null : (
                <div className="rec-kw">
                  {["low back pain", "nurses", "core stability"].map((k) => (
                    <SkelFill key={k}>
                      <span className="rh-tag rh-tag--static">{k}</span>
                    </SkelFill>
                  ))}
                </div>
              )}
              <h2 className="rec-h">Abstract</h2>
              <div className="rec-abs">
                <p>
                  <SkelText>
                    {known?.abstractSnippet || SAMPLE.abstract}
                  </SkelText>
                </p>
              </div>
              <SkelFill block>
                <Notice tone="info" icon="file" title="No thesis PDF yet">
                  The full thesis has not been added to Research Hub.
                </Notice>
              </SkelFill>
              <p className="rec-check">
                Thinking of a similar topic? <a>Check a similar idea</a>
              </p>
            </article>
            <aside className="rec-side">
              {archived ? null : (
                <SkelFill>
                  <ResearchId
                    value={match.code ?? SAMPLE.researchId}
                    size="lg"
                  />
                </SkelFill>
              )}
              <MetaList
                stacked
                items={[
                  {
                    label: "Program",
                    value: <SkelText>Doctor of Physical Therapy</SkelText>,
                  },
                  {
                    label: "Institute",
                    value: (
                      <SkelText>
                        Institute of Physical Medicine, Peshawar
                      </SkelText>
                    ),
                  },
                  {
                    label: "Year",
                    value: (
                      <span className="tnum">
                        {text(known?.year?.toString(), "2026")}
                      </span>
                    ),
                  },
                  {
                    label: "Supervisor",
                    value: (
                      <PersonSkeleton
                        name={known?.supervisor ?? SAMPLE.supervisor}
                        sub="Assistant Professor"
                      />
                    ),
                  },
                ]}
              />
              <div className="rec-cite">
                <b>Cite this thesis</b>
                <p>
                  <SkelText>
                    Khan A. {known?.title ?? SAMPLE.title} [DPT thesis].
                    Peshawar: Khyber Medical University; 2026.
                  </SkelText>
                </p>
                <Button size="sm" variant="quiet" icon="copy">
                  Copy citation
                </Button>
              </div>
            </aside>
          </div>
        </div>
      </PendingPage>
    </PublicFrame>
  )
}

export function RecordMissing() {
  return (
    <PublicFrame>
      <div className="rec">
        <EmptyState
          icon="search"
          title="We could not find this thesis in the library"
          body="The link may be wrong, or the record is no longer public."
          action={
            <Button variant="primary" link={{ to: "/library" }}>
              Search the library
            </Button>
          }
        />
      </div>
    </PublicFrame>
  )
}
