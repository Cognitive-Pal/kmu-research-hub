import { ResearchCard } from "@/components/rh"
import { recordLink } from "./record-link"
import type { LibraryResult } from "./library.queries"

/** One library search result. */
export function ResultCard({
  item: r,
  highlight,
}: {
  item: LibraryResult["results"][number]
  highlight?: string
}) {
  return (
    <ResearchCard
      title={r.title}
      student={r.students || "Student not recorded"}
      supervisor={r.supervisor ?? "not recorded"}
      abstract={r.abstractSnippet || undefined}
      id={r.researchCode ?? undefined}
      program={r.program ?? "Program not recorded"}
      institute={r.institute}
      year={r.year ?? ""}
      pdf={r.hasPdf}
      highlight={highlight}
      link={recordLink(r)}
    />
  )
}
