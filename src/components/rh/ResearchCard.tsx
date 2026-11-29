import { Link } from "@tanstack/react-router"
import { Icon } from "./Icon"
import { ResearchId } from "./ResearchId"
import { cx } from "./cx"
import type { ReactNode } from "react"
import type { LinkOptions } from "@tanstack/react-router"

export type ResearchCardProps = {
  title: string
  student: string
  supervisor: string
  id: string
  program: string
  institute: string
  year: number | string
  abstract?: string
  pdf?: boolean
  /** Search term to mark in the title and abstract. */
  highlight?: string
  link: LinkOptions
  className?: string
}

function mark(text: string, term?: string): ReactNode {
  const i = term ? text.toLowerCase().indexOf(term.toLowerCase()) : -1
  if (!term || i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  )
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
      </p>
      {p.abstract ? (
        <p className="rh-rcard__abs">{mark(p.abstract, p.highlight)}</p>
      ) : null}
      <div className="rh-rcard__meta">
        <ResearchId value={p.id} />
        <span>{p.program}</span>
        <i className="sep" />
        <span>{p.institute}</span>
        <i className="sep" />
        <span className="tnum">{p.year}</span>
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
