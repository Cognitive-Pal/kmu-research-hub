import { toPersonCard } from "@/domain/directory"
import { withCounts } from "@/domain/facets"
import {
  instituteFacet,
  instituteOptions,
  peopleCount,
  peoplePage,
  tagFacet,
} from "../repos/directory.server"
import { tagsByIds } from "../repos/tags.server"
import type { PeopleQuery } from "@/domain/directory"
import type { Deps } from "../deps.server"

/** Public. Returns cards only: private fields stop here. */
export async function searchDirectory({ db }: Deps, q: PeopleQuery) {
  const [rows, total, interest, skill, institute, chosenTags, institutes] =
    await Promise.all([
      peoplePage(db, q),
      peopleCount(db, q),
      tagFacet(db, q, "interest"),
      tagFacet(db, q, "skill"),
      instituteFacet(db, q),
      tagsByIds(db, [...(q.interest ?? []), ...(q.skill ?? [])]),
      instituteOptions(db),
    ])
  return {
    people: rows.map(toPersonCard),
    total,
    page: q.page ?? 1,
    facets: {
      interest,
      skill,
      institute: withCounts(institutes, institute),
    },
    /** Names for the chosen filters, which may be missing from the facets. */
    chosenTags,
  }
}
