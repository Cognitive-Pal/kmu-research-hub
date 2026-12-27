import { Link } from "@tanstack/react-router"
import { recordLink } from "@/features/library/record-link"
import type { LibraryResult } from "@/features/library/library.queries"

const LISTED = 6

/** The newest records as a short ledger. */
export function HomeNewest({ result }: { result: LibraryResult }) {
  const rows = result.results.slice(0, LISTED)
  if (!rows.length) return null
  return (
    <section className="front-sec" aria-labelledby="front-newest">
      <div className="front-sec__head">
        <h2 id="front-newest">Newest in the library</h2>
        <Link to="/library">
          See all {result.total.toLocaleString("en-US")}
        </Link>
      </div>
      <ul className="front-ledger">
        {rows.map((r) => (
          <li key={r.id}>
            <Link {...recordLink(r)}>
              <span className="front-ledger__year tnum">{r.year ?? ""}</span>
              <span className="rh-thesis">{r.title}</span>
              <span className="front-ledger__who">
                {r.students || "Student not recorded"}
              </span>
              <span className="front-ledger__where">
                {[r.institute, r.program].filter(Boolean).join(", ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
