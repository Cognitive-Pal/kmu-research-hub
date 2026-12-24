import { useQueryClient } from "@tanstack/react-query"
import { SAMPLE } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { RecordPage } from "./record-page"
import { libraryKeys } from "./library.queries"
import type { LibraryRecord, LibraryResult } from "./library.queries"

type LibraryItem = LibraryResult["results"][number]

type Match = { code?: string; id?: string }

/** What a library result list already knows about a record, if one was loaded. */
function useListedRecord(match: Match) {
  return useQueryClient()
    .getQueriesData<LibraryResult>({ queryKey: libraryKeys.all })
    .flatMap(([, data]) => data?.results ?? [])
    .find((r) =>
      // Submitted research opens by its Research ID, or by its id until it has one.
      match.code ? (r.researchCode ?? r.id) === match.code : r.id === match.id
    )
}

/** A usual record: approved submitted research, or an archive record, with what the list knew. */
function sampleRecord(match: Match, known?: LibraryItem): LibraryRecord {
  const archived = !match.code
  const title = known?.title ?? SAMPLE.title
  const authors = (known?.students || SAMPLE.student).split(", ")
  const supervisor = known?.supervisor ?? SAMPLE.supervisor
  return {
    id: known?.id ?? match.id ?? "sample",
    researchCode: known ? known.researchCode : (match.code ?? null),
    source: archived ? "archive" : "submitted",
    verified: known?.verified ?? true,
    title,
    abstract: known?.abstractSnippet || SAMPLE.abstract,
    keywords: archived ? [] : ["low back pain", "nurses", "core stability"],
    year: known?.year ?? 2026,
    stage: "title_approved",
    approvedAt: archived || known?.verified === false ? null : new Date(),
    authors,
    leadAuthor: archived ? null : (authors[0] ?? null),
    supervisor: { name: supervisor, designation: "Assistant Professor" },
    coSupervisor: null,
    institute: {
      code: known?.institute ?? "IPMR",
      name:
        known?.instituteName ??
        "Institute of Physical Medicine and Rehabilitation",
      city: "Peshawar",
    },
    program: "Doctor of Physical Therapy",
    citation: `Khan A. ${title} [DPT thesis]. Peshawar: Khyber Medical University; 2026.`,
    pdf: { available: false, canDownload: false, sizeBytes: null },
    related: [],
  }
}

/** A record while it loads: the real page, drawn with what the library list showed and samples. */
export function RecordPageSkeleton(match: Match) {
  const known = useListedRecord(match)
  return (
    <PendingPage>
      <RecordPage record={sampleRecord(match, known)} />
    </PendingPage>
  )
}
