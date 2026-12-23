import { Link } from "@tanstack/react-router"
import { Icon } from "./Icon"
import { ResearchId } from "./ResearchId"
import { SkelFill, SkelText } from "./Skeleton"
import { SAMPLE } from "./skeleton-samples"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { LinkOptions } from "@tanstack/react-router"

export type ResearchCardProps = {
  title: string
  student: string
  supervisor: string
  coSupervisor?: string
  /** Research ID; archive records have none. */
  id?: string
  program: string
  institute: string
  year: number | string
  abstract?: string
  pdf?: boolean
  /** A status shown first in the meta line, such as Verified. */
  status?: ReactNode
  /** Search term to mark in the title and abstract. */
  highlight?: string
  link: LinkOptions
  className?: string
}

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Marks each search word (3 letters or more) wherever it appears. */
function mark(text: string, term?: string): ReactNode {
  const words = (term ?? "")
    .split(/\s+/)
    .filter((w) => w.length >= 3)
    .map(escape)
  if (!words.length) return text
  const parts = text.split(new RegExp(`(${words.join("|")})`, "gi"))
  return parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))
}

export function ResearchCard(p: ResearchCardProps) {
  return (
    <article className={cx("rh-rcard", p.className)}>
      <Link {...p.link} className="rh-rcard__title">
        {mark(p.title, p.highlight)}
      </Link>
      <p className="rh-rcard__people">
        {p.student}
        <span> · Supervised by </span>
        {p.supervisor}
        {p.coSupervisor ? (
          <>
            <span>, co-supervised by </span>
            {p.coSupervisor}
          </>
        ) : null}
      </p>
      {p.abstract ? (
        <p className="rh-rcard__abs">{mark(p.abstract, p.highlight)}</p>
      ) : null}
      <div className="rh-rcard__meta">
        {p.status}
        {p.id ? <ResearchId value={p.id} /> : null}
        <span>{p.program}</span>
        <i className="sep" />
        <span>{p.institute}</span>
        {p.year ? (
          <>
            <i className="sep" />
            <span className="tnum">{p.year}</span>
          </>
        ) : null}
        {p.pdf ? (
          <span className="rh-rcard__pdf">
            <Icon name="file" />
            Thesis PDF
          </span>
        ) : null}
      </div>
    </article>
  )
}

/** A result while loading: sample text of usual length in the same places. */
export function ResearchCardSkeleton({ className }: { className?: string }) {
  return (
    <article className={cx("rh-rcard", className)}>
      <span className="rh-rcard__title">
        <SkelText>{SAMPLE.title}</SkelText>
      </span>
      <p className="rh-rcard__people">
        <SkelText>
          {SAMPLE.student} · Supervised by {SAMPLE.supervisor}
        </SkelText>
      </p>
      <div className="rh-rcard__meta">
        <SkelFill>
          <ResearchId value={SAMPLE.researchId} />
        </SkelFill>
        <span>
          <SkelText>DPT</SkelText>
        </span>
        <i className="sep" />
        <span>
          <SkelText>IPMR</SkelText>
        </span>
        <i className="sep" />
        <span className="tnum">
          <SkelText>2025</SkelText>
        </span>
      </div>
    </article>
  )
}
