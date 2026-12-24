import { Link } from "@tanstack/react-router"
import { useState } from "react"
import { shelfSpines } from "@/domain/shelf"
import { recordLink } from "@/features/library/record-link"
import type { CSSProperties } from "react"
import type { LibraryResult } from "@/features/library/library.queries"

/**
 * The newest records as thesis spines on a shelf. Pointing at a book (or tabbing to it)
 * pulls it out and names it underneath.
 */
export function HomeShelf({ result }: { result: LibraryResult }) {
  const spines = shelfSpines(result.results)
  const [hovered, setHovered] = useState<number | null>(null)
  if (!spines.length) return null
  const open = hovered === null ? null : spines[hovered]?.record

  return (
    <div className="front-shelf">
      <div className="front-shelf__row">
        {spines.map((s, i) => (
          <Link
            key={s.record.id}
            {...recordLink(s.record)}
            className={`front-spine front-spine--${s.kind}`}
            style={
              {
                width: s.width,
                height: `${s.height}%`,
                "--i": i,
              } as CSSProperties
            }
            onMouseEnter={() => setHovered(i)}
            onFocus={() => setHovered(i)}
            onMouseLeave={() => setHovered((h) => (h === i ? null : h))}
            onBlur={() => setHovered((h) => (h === i ? null : h))}
          >
            <span className="front-spine__t">{s.record.title}</span>
            <span className="front-spine__y">{s.year}</span>
          </Link>
        ))}
      </div>
      <div className="front-shelf__cap" aria-live="polite">
        {open ? (
          <p className="front-cap" key={open.id}>
            <span className="front-cap__id">
              {open.researchCode ?? "Archive record"}
            </span>
            <span className="front-cap__t">{open.title}</span>
          </p>
        ) : (
          <p className="front-cap front-cap--idle">
            <span>Newest in the library</span>
            <Link to="/library">
              Browse all {result.libraryTotal.toLocaleString("en-US")}
            </Link>
          </p>
        )}
      </div>
    </div>
  )
}
