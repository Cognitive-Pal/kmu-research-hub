/** How many of the newest records stand on the homepage shelf. */
export const SHELF_SIZE = 9

export type SpineKind = "binding" | "ink" | "paper" | "lean"

/** Widths and heights repeat in this order, so the shelf looks hand-stacked yet never changes between renders. */
const WIDTHS = [44, 40, 34, 48, 38, 42, 36, 46, 40]
const HEIGHTS = [92, 98, 82, 94, 86, 96, 79, 90, 86]
const COLOURS: Array<SpineKind> = ["binding", "ink", "paper", "binding"]

/**
 * The newest records drawn as thesis spines on a shelf. The last book leans,
 * like the leaning spine in the product mark.
 */
export function shelfSpines<T extends { year: number | null }>(
  records: Array<T>
) {
  const shelf = records.slice(0, SHELF_SIZE)
  return shelf.map((record, i) => ({
    record,
    year: record.year ? String(record.year) : "",
    kind:
      i > 0 && i === shelf.length - 1
        ? ("lean" as const)
        : (COLOURS[i % COLOURS.length] ?? "binding"),
    width: WIDTHS[i] ?? 40,
    height: HEIGHTS[i] ?? 90,
  }))
}

/**
 * A shelf of outlines for an empty library: the same sizes as real books, so the
 * hero keeps its shape before the first thesis arrives.
 */
export function emptyShelf() {
  return Array.from({ length: SHELF_SIZE }, (_, i) => ({
    width: WIDTHS[i] ?? 40,
    height: HEIGHTS[i] ?? 90,
    lean: i === SHELF_SIZE - 1,
  }))
}
