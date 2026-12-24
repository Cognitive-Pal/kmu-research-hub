import { LibraryHeader } from "@/features/library/library-header"
import { HomeCheck } from "./home-check"
import { HomeFooter } from "./home-footer"
import { HomeHero } from "./home-hero"
import { HomeJoin } from "./home-join"
import { HomeNewest } from "./home-newest"
import { HomeRoles } from "./home-roles"
import { HomeSteps } from "./home-steps"
import type { LibraryResult } from "@/features/library/library.queries"

/** The public front door. `result` is the library's newest page, which feeds the figures, shelf and lists. */
export function HomePage({ result }: { result: LibraryResult }) {
  return (
    <div className="pub front">
      <span className="front-progress" aria-hidden="true" />
      <LibraryHeader />
      <main>
        <HomeHero result={result} />
        <HomeSteps />
        <HomeCheck />
        <HomeNewest result={result} />
        <HomeRoles />
        <HomeJoin />
      </main>
      <HomeFooter />
    </div>
  )
}
