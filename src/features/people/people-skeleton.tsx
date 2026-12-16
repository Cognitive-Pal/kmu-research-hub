import {
  FacetGroupSkeleton,
  PersonSkeleton,
  SearchBar,
  SkelText,
} from "@/components/rh"
import { PeopleHero } from "./people-hero"

/** The directory while its first people load: the real hero, with sample filters and cards. */
export function PeopleSkeleton({ q }: { q?: string }) {
  return (
    <div className="route-pending" inert aria-busy="true">
      <span className="rh-sr" role="status">
        Loading people
      </span>
      <PeopleHero>
        <SearchBar
          label="Search people by name"
          placeholder="Search by name"
          value={q}
        />
      </PeopleHero>
      <div className="lib-body">
        <aside className="lib-side">
          <div className="lib-side__title">
            <span className="rh-overline">Filter people</span>
          </div>
          <FacetGroupSkeleton
            title="Research interests"
            options={["Stroke", "Low Back Pain", "Asthma", "Exercise Therapy"]}
          />
          <FacetGroupSkeleton
            title="Skills"
            options={["statistics", "data analysis", "clinical research"]}
          />
        </aside>
        <section className="lib-results">
          <p className="lib-bar__count">
            <SkelText>1,284 people</SkelText>
          </p>
          {[0, 1, 2, 3].map((i) => (
            <div className="person-card" key={i}>
              <PersonSkeleton
                name="Ayesha Khan"
                sub="Doctor of Physical Therapy · Semester 9"
              />
              <p>
                <SkelText>Stroke, Low Back Pain, Exercise Therapy</SkelText>
              </p>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
