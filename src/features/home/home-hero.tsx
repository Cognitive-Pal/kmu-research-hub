import { Link, useNavigate } from "@tanstack/react-router"
import { LibrarySearchBox } from "@/features/library/library-search-box"
import { HomeShelf } from "./home-shelf"
import type { LibraryResult } from "@/features/library/library.queries"

export function HomeHero({ result }: { result: LibraryResult }) {
  const navigate = useNavigate()
  return (
    <section className="front-hero front-cloth">
      <div className="front-hero__copy">
        <h1>
          <span className="front-rise">
            <span>KMU research,</span>
          </span>{" "}
          <span className="front-rise">
            <span>on one shelf</span>
          </span>
        </h1>
        <div className="front-hero__side">
          <p>
            Find what Khyber Medical University has already studied. Check your
            own title against it, then send it to your supervisor.
          </p>
          <LibrarySearchBox
            onSearch={(q) =>
              void navigate({ to: "/library", search: { q: q || undefined } })
            }
          />
          {result.popular.length ? (
            <p className="front-hero__popular">
              <span>Popular</span>
              {result.popular.map((k) => (
                <Link key={k} to="/library" search={{ q: k }}>
                  {k}
                </Link>
              ))}
            </p>
          ) : null}
        </div>
      </div>
      <HomeShelf result={result} />
    </section>
  )
}
