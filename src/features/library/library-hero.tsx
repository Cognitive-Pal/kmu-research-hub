import { useQuery } from "@tanstack/react-query"
import { Button, SkelText } from "@/components/rh"
import { hasRole } from "@/domain/authz"
import { sessionQuery } from "@/features/auth/auth.queries"
import { LibrarySearchBox } from "./library-search-box"

/** The top of the library: the question people arrive with, the search, and the title test. */
export function LibraryHero({
  q,
  popular,
  onSearch,
}: {
  q?: string
  popular: Array<string>
  onSearch: (q: string) => void
}) {
  const { data: session } = useQuery(sessionQuery)
  // Only students can test a title; a visitor is asked to sign in on the way there.
  const canTest = !session || hasRole(session, "student")
  return (
    <section className="lt-hero">
      <div className="lt-hero__main">
        <span className="rh-overline">Research library</span>
        <h1>Has someone already studied your topic?</h1>
        <p className="lt-hero__lead">
          Search current and past theses from KMU institutes. See what was
          studied, who supervised it, and what is still open for you.
        </p>
        <LibrarySearchBox key={q ?? ""} value={q} onSearch={onSearch} />
        {popular.length ? (
          <div className="lt-hero__popular">
            Popular
            {popular.map((k) => (
              <button
                key={k}
                type="button"
                className="lib-link"
                onClick={() => onSearch(k)}
              >
                <SkelText>{k}</SkelText>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {canTest ? (
        <aside className="lt-hero__test" aria-labelledby="test-title">
          <h2 id="test-title">Have a title in mind?</h2>
          <p>
            Compare it with the whole library and see the closest theses before
            you send it to a supervisor.
          </p>
          <Button variant="secondary" link={{ to: "/test-a-title" }}>
            Test your title
          </Button>
        </aside>
      ) : null}
    </section>
  )
}
