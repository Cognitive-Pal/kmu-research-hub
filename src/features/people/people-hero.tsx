import type { ReactNode } from "react"

/** The top of the directory, the same while loading: what it is, then the name search. */
export function PeopleHero({ children }: { children: ReactNode }) {
  return (
    <section className="lib-hero">
      <span className="rh-overline">People directory</span>
      <h1>People</h1>
      <p>
        Students and supervisors of KMU institutes. Filter by research interest
        or skill, then send a message. Email addresses stay private.
      </p>
      {children}
    </section>
  )
}
