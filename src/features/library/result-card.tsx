import { ResearchCard, StatusBadge } from "@/components/rh"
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
      coSupervisor={r.coSupervisor ?? undefined}
      abstract={r.abstractSnippet || undefined}
      id={r.researchCode ?? undefined}
      status={
        r.verified ? (
          <StatusBadge status="verified" />
        ) : (
          <StatusBadge status="pending">Unverified</StatusBadge>
        )
      }
      program={r.program ?? "Program not recorded"}
      institute={r.instituteName}
      year={r.year ?? ""}
      pdf={r.hasPdf}
      highlight={highlight}
      link={recordLink(r)}
    />
  )
}
