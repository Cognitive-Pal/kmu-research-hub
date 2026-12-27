import { LibraryHeader } from "@/features/library/library-header"
import { HomeClosing } from "./home-closing"
import { HomeHero } from "./home-hero"
import { HomeNewest } from "./home-newest"
import { HomeStart } from "./home-start"
import { HomeStory } from "./home-story"
import type { LibraryResult } from "@/features/library/library.queries"

/** The public homepage. `result` is the library's newest page, which fills the shelf and the list. */
export function HomePage({ result }: { result: LibraryResult }) {
  return (
    <div className="pub front">
      <LibraryHeader />
      <main>
        <HomeHero result={result} />
        <HomeStory />
        <HomeNewest result={result} />
        <HomeStart />
        <HomeClosing />
      </main>
    </div>
  )
}
