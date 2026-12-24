import { SAMPLE } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { LibrarySearch } from "./library-search"
import type { LibrarySearchState } from "./library-search"
import type { LibraryResult } from "./library.queries"

const options = (labels: Array<string>, count: number) =>
  labels.map((label) => ({ value: label, label, count }))

/** A usual first page, sized like real results and filters. */
const SAMPLE_LIBRARY: LibraryResult = {
  total: 5,
  libraryTotal: 1284,
  page: 1,
  results: [0, 1, 2, 3, 4].map((i) => ({
    id: `sample-${i}`,
    researchCode: SAMPLE.researchId,
    source: "submitted",
    verified: true,
    title: SAMPLE.title,
    abstractSnippet: `${SAMPLE.abstract.slice(0, 150)}…`,
    students: SAMPLE.student,
    supervisor: SAMPLE.supervisor,
    coSupervisor: null,
    program: SAMPLE.program,
    institute: "IPMR",
    instituteName: "Institute of Physical Medicine and Rehabilitation",
    year: 2025,
    hasPdf: false,
  })),
  facets: {
    program: options(["Doctor of Physical Therapy", "MS Physical Therapy"], 12),
    year: options(["2026", "2025", "2024", "2023", "2022"], 12),
    supervisor: options(
      ["Dr. Farah Naz", "Dr. Imran Ullah", "Dr. Saima Gul"],
      4
    ),
    institute: options(
      ["Institute of Physical Medicine and Rehabilitation"],
      24
    ),
    hasPdf: 12,
  },
  didYouMean: null,
  popular: ["field hockey", "grip strength", "sleep quality"],
}

/** The library while its first results load: the real page, drawn with sample results. */
export function LibrarySkeleton({ search }: { search: LibrarySearchState }) {
  return (
    <PendingPage label="Loading the library">
      <LibrarySearch
        search={search}
        result={SAMPLE_LIBRARY}
        onChange={() => undefined}
      />
    </PendingPage>
  )
}
