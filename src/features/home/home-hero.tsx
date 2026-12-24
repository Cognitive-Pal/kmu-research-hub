import { Link, useNavigate } from "@tanstack/react-router"
import { Fragment, useState } from "react"
import { LibrarySearchBox } from "@/features/library/library-search-box"
import { useCountUp } from "@/hooks/use-count-up"
import { useTypedPlaceholder } from "@/hooks/use-typed-placeholder"
import { HomeShelf } from "./home-shelf"
import type { CSSProperties } from "react"
import type { LibraryResult } from "@/features/library/library.queries"

const PLACEHOLDER = "Search by topic or title"
const TOPICS = [
  "stroke rehabilitation",
  "cardiac rehabilitation",
  "knee osteoarthritis",
  "low back pain in nurses",
]
const LEAD = "Know what KMU has studied"
const REST = "before you choose your topic."

/** Each word of the headline settles into focus in turn. */
const words = (text: string, from: number) =>
  text.split(" ").map((w, i) => (
    <Fragment key={w + i}>
      <span className="front-w" style={{ "--i": from + i } as CSSProperties}>
        {w}
      </span>{" "}
    </Fragment>
  ))

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

export function HomeHero({ result }: { result: LibraryResult }) {
  const navigate = useNavigate()
  const [focused, setFocused] = useState(false)
  const placeholder = useTypedPlaceholder(
    PLACEHOLDER,
    result.popular.length ? result.popular : TOPICS,
    { paused: focused }
  )
  const institutes = result.facets.institute.length
  const programs = result.facets.program.length
  const theses = useCountUp(result.libraryTotal, { delay: 700 })
  const shownInstitutes = useCountUp(institutes, { delay: 780 })
  const shownPrograms = useCountUp(programs, { delay: 860 })

  return (
    <section className="front-hero">
      <div className="front-wrap front-hero__grid">
        <div className="front-hero__copy">
          <span
            className="rh-overline front-in"
            style={{ "--d": 0 } as CSSProperties}
          >
            The research registry of Khyber Medical University
          </span>
          <h1 className="front-h1">
            {words(LEAD, 0)}
            <span className="front-h1__muted">{words(REST, 5)}</span>
          </h1>
          <p
            className="front-lead front-in"
            style={{ "--d": 5 } as CSSProperties}
          >
            Search every approved title and completed thesis from KMU
            institutes. Check your idea against all of them, then send it to
            your supervisor from the same place.
          </p>
          <div
            className="front-in"
            style={{ "--d": 6 } as CSSProperties}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          >
            <LibrarySearchBox
              placeholder={placeholder}
              onSearch={(q) =>
                void navigate({ to: "/library", search: { q: q || undefined } })
              }
            />
          </div>
          {result.popular.length ? (
            <p
              className="front-hint front-in"
              style={{ "--d": 7 } as CSSProperties}
            >
              Popular:{" "}
              {result.popular.map((k, i) => (
                <span key={k}>
                  {i ? <span aria-hidden="true"> · </span> : null}
                  <Link to="/library" search={{ q: k }}>
                    {k}
                  </Link>
                </span>
              ))}
            </p>
          ) : null}
          <dl
            className="front-stats front-in"
            style={{ "--d": 8 } as CSSProperties}
          >
            <Stat value={theses} final={result.libraryTotal}>
              {plural(
                result.libraryTotal,
                "thesis on record",
                "theses on record"
              )}
            </Stat>
            <Stat value={shownInstitutes} final={institutes}>
              {plural(institutes, "institute", "institutes")}
            </Stat>
            <Stat value={shownPrograms} final={programs}>
              {plural(programs, "program", "programs")}
            </Stat>
          </dl>
        </div>
        <HomeShelf result={result} />
      </div>
    </section>
  )
}

/** A figure that counts up on screen; screen readers get the final number only. */
function Stat({
  value,
  final,
  children,
}: {
  value: number
  final: number
  children: string
}) {
  return (
    <div className="front-stat">
      <dt>{children}</dt>
      <dd>
        <span aria-hidden="true">{value.toLocaleString("en-US")}</span>
        <span className="rh-sr">{final.toLocaleString("en-US")}</span>
      </dd>
    </div>
  )
}
