import type { LibraryRecord } from "./library.queries"

/** The page's meta description: the abstract, or a short line, cut to 160 characters. */
export function recordDescription(r: LibraryRecord): string {
  const text = r.abstract ?? `${r.title}. A thesis at ${r.institute.name}.`
  return text.length <= 160
    ? text
    : `${text.slice(0, text.lastIndexOf(" ", 157))}…`
}
