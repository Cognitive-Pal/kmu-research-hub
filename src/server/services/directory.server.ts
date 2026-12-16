import { toPersonCard } from "@/domain/directory"
import {
  instituteFacet,
  peopleCount,
  peoplePage,
  tagFacet,
} from "../repos/directory.server"
import { tagsByIds } from "../repos/tags.server"
import type { PeopleQuery } from "@/domain/directory"
import type { Deps } from "../deps.server"

/** Public. Returns cards only: private fields stop here. */
export async function searchDirectory({ db }: Deps, q: PeopleQuery) {
  const [rows, total, interest, skill, institute, chosenTags] =
    await Promise.all([
      peoplePage(db, q),
      peopleCount(db, q),
      tagFacet(db, q, "interest"),
      tagFacet(db, q, "skill"),
      instituteFacet(db, q),
      tagsByIds(db, [...(q.interest ?? []), ...(q.skill ?? [])]),
    ])
  return {
    people: rows.map(toPersonCard),
    total,
    page: q.page ?? 1,
    facets: { interest, skill, institute },
    /** Names for the chosen filters, which may be missing from the facets. */
    chosenTags,
  }
}
