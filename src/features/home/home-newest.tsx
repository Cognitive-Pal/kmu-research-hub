import { Link } from "@tanstack/react-router"
import { Button, ResearchId, StatusBadge } from "@/components/rh"
import { ResultCard } from "@/features/library/result-card"
import { recordLink } from "@/features/library/record-link"
import type { CSSProperties } from "react"
import type { LibraryResult } from "@/features/library/library.queries"

const LISTED = 3

/** The newest records, and beside them the newest one whose thesis can be read. */
export function HomeNewest({ result }: { result: LibraryResult }) {
  const newest = result.results.slice(0, LISTED)
  if (!newest.length) return null
  const thesis = result.results.find((r) => r.hasPdf)
  return (
    <section className="front-sec" aria-labelledby="front-newest">
      <div className={`front-wrap${thesis ? " front-newest" : ""}`}>
        <div>
          <div className="front-head front-head--row front-reveal">
            <div className="front-head">
              <span className="rh-overline">Research library</span>
              <h2 className="front-h2" id="front-newest">
                Newest in the library
              </h2>
            </div>
            <Button link={{ to: "/library" }} iconRight="arrow-right">
              Open the library
            </Button>
          </div>
          {newest.map((r, i) => (
            <div
              key={r.id}
              className="front-card front-reveal"
              style={{ "--i": i } as CSSProperties}
            >
              <ResultCard item={r} />
            </div>
          ))}
        </div>
        {thesis ? (
          <aside
            className="front-thesis front-reveal"
            style={{ "--i": 1 } as CSSProperties}
            aria-labelledby="front-thesis"
          >
            <span className="rh-overline">Latest completed thesis</span>
            <h3 id="front-thesis">{thesis.title}</h3>
            <p className="front-thesis__people">
              {thesis.students || "Student not recorded"}
              {thesis.supervisor ? (
                <span> · Supervised by {thesis.supervisor}</span>
              ) : null}
            </p>
            {thesis.abstractSnippet ? <p>{thesis.abstractSnippet}</p> : null}
            {thesis.researchCode ? (
              <ResearchId
                value={thesis.researchCode}
                size="lg"
                className="front-stamp"
              />
            ) : null}
            <div className="front-thesis__foot">
              <StatusBadge status="completed" />
              <Link {...recordLink(thesis)}>Read the record</Link>
            </div>
          </aside>
        ) : null}
      </div>
    </section>
  )
}
