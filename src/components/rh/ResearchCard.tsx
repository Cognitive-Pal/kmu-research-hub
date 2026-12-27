import { Link } from "@tanstack/react-router"
import { Icon } from "./Icon"
import { ResearchId } from "./ResearchId"
import { SkelFill, SkelText } from "./Skeleton"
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
export function markWords(text: string, term?: string): ReactNode {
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
        <SkelText>{markWords(p.title, p.highlight)}</SkelText>
      </Link>
      <p className="rh-rcard__people">
        <SkelText>{p.student}</SkelText>
        <span> · Supervised by </span>
        <SkelText>{p.supervisor}</SkelText>
        {p.coSupervisor ? (
          <>
            <span>, co-supervised by </span>
            <SkelText>{p.coSupervisor}</SkelText>
          </>
        ) : null}
      </p>
      {p.abstract ? (
        <p className="rh-rcard__abs">
          <SkelText>{markWords(p.abstract, p.highlight)}</SkelText>
        </p>
      ) : null}
      <div className="rh-rcard__meta">
        {p.status}
        {p.id ? <ResearchId value={p.id} /> : null}
        <span>
          <SkelText>{p.program}</SkelText>
        </span>
        <i className="sep" />
        <span>
          <SkelText>{p.institute}</SkelText>
        </span>
        {p.year ? (
          <>
            <i className="sep" />
            <span className="tnum">
              <SkelText>{p.year}</SkelText>
            </span>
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
