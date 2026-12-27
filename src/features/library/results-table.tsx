import { Link } from "@tanstack/react-router"
import { Fragment, useId, useState } from "react"
import { Button, Icon, SkelText, markWords } from "@/components/rh"
import { recordLink } from "./record-link"
import type { ReactNode } from "react"
import type { LibraryResult } from "./library.queries"

type Item = LibraryResult["results"][number]

/** Library results as table rows. A row number opens the abstract and full names under its row. */
export function ResultsTable({
  head,
  results,
  programs,
  start,
  highlight,
  empty,
}: {
  /** The heading row. Left out where only phones see the table, which hide it. */
  head?: ReactNode
  results: Array<Item>
  /** Full program names by code. */
  programs: Map<string, string>
  /** The number of the first row. */
  start: number
  highlight?: string
  empty?: ReactNode
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const uid = useId()
  function toggle(id: string) {
    const next = new Set(open)
    if (!next.delete(id)) next.add(id)
    setOpen(next)
  }
  return (
    <>
      <div className="lt-scroll">
        <table className="lt-table">
          {head ? <thead>{head}</thead> : null}
          <tbody>
            {results.map((r, i) => {
              const on = open.has(r.id)
              const program = r.program ? programs.get(r.program) : undefined
              return (
                <Fragment key={r.id}>
                  <tr className="lt-row" data-open={on || undefined}>
                    <td className="lt-n">
                      <button
                        type="button"
                        aria-expanded={on}
                        aria-controls={on ? uid + r.id : undefined}
                        aria-label={`Row ${start + i}: details`}
                        onClick={() => toggle(r.id)}
                      >
                        {start + i}
                        <Icon name="chevron-right" />
                      </button>
                    </td>
                    <td className="lt-c-title">
                      <Link {...recordLink(r)} className="lt-title">
                        <SkelText>{markWords(r.title, highlight)}</SkelText>
                      </Link>
                    </td>
                    <td className="lt-c-students">
                      <Clamp text={r.students} none="Student not recorded" />
                    </td>
                    <td>
                      <Clamp text={r.supervisor} />
                    </td>
                    <td title={program}>
                      <Clamp text={r.program} />
                    </td>
                    <td title={r.instituteName}>
                      <Clamp text={r.institute} />
                    </td>
                    <td className="lt-c-year tnum">
                      <SkelText>{r.year ?? ""}</SkelText>
                    </td>
                    <td className="lt-c-record">
                      <RecordState item={r} />
                    </td>
                    <td>
                      {r.hasPdf ? (
                        <span className="lt-pdf">
                          <Icon name="file" />
                          PDF
                        </span>
                      ) : null}
                    </td>
                  </tr>
                  {on ? (
                    <tr className="lt-more" id={uid + r.id}>
                      <td className="lt-n" />
                      <td colSpan={8}>
                        <Details item={r} program={program} mark={highlight} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {results.length ? null : empty}
    </>
  )
}

const Clamp = ({
  text,
  none = "Not recorded",
}: {
  text: string | null
  none?: string
}) =>
  text ? (
    <span className="lt-clamp">
      <SkelText>{text}</SkelText>
    </span>
  ) : (
    <span className="lt-muted">{none}</span>
  )

function RecordState({ item: r }: { item: Item }) {
  if (!r.verified)
    return (
      <span className="lt-unverified">
        <Icon name="clock" />
        Unverified
      </span>
    )
  return r.researchCode ? (
    <span className="lt-id">
      <SkelText>{r.researchCode}</SkelText>
    </span>
  ) : (
    <span className="lt-muted">Past thesis</span>
  )
}

function Details({
  item: r,
  program,
  mark,
}: {
  item: Item
  program?: string
  mark?: string
}) {
  const facts = [
    ["Students", r.students],
    ["Supervisor", r.supervisor],
    ["Co-supervisor", r.coSupervisor],
    ["Program", program ?? r.program],
    ["Institute", r.instituteName],
  ].filter(([, v]) => v)
  return (
    <div className="lt-details">
      <div>
        <p>
          {r.abstractSnippet
            ? markWords(r.abstractSnippet, mark)
            : "No abstract recorded."}
        </p>
        <Button size="sm" link={recordLink(r)}>
          Open the record
        </Button>
      </div>
      <dl>
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
