import { PendingPage } from "@/components/app/route-states"
import { PeopleSearch } from "./people-search"
import type { PeopleResult, PeopleSearchState } from "./people.queries"

const interests = ["Stroke", "Low Back Pain", "Exercise Therapy"]
const skills = ["statistics", "data analysis", "clinical research"]

/** A usual first page, sized like real people and filters. */
const SAMPLE_PEOPLE: PeopleResult = {
  people: ["Ayesha Khan", "Muhammad Bilal", "Sana Gul", "Hamza Yousaf"].map(
    (name, i) => ({
      id: `sample-${i}`,
      name,
      institute: "Institute of Physical Medicine and Rehabilitation",
      line: "Doctor of Physical Therapy · Semester 9",
      interests,
      skills,
    })
  ),
  total: 4,
  page: 1,
  facets: {
    interest: interests.map((label) => ({ value: label, label, count: 12 })),
    skill: skills.map((label) => ({ value: label, label, count: 8 })),
    institute: ["Institute of Physical Medicine and Rehabilitation"].map(
      (label) => ({ value: label, label, count: 24 })
    ),
  },
  chosenTags: [],
}

const ignore = () => undefined

/** The directory while its first people load: the real page, drawn with sample people. */
export function PeopleSkeleton({ search }: { search: PeopleSearchState }) {
  return (
    <PendingPage label="Loading people">
      <PeopleSearch
        search={search}
        result={SAMPLE_PEOPLE}
        onRetry={ignore}
        onChange={ignore}
      />
    </PendingPage>
  )
}
