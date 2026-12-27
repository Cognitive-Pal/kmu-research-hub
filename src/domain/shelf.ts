export type Cloth = "wine" | "paper" | "ink" | "brass"
export type ShelfBook<T> = {
  /** The thesis this spine stands for; a blank spine has none. */
  record: T | null
  cloth: Cloth
  /** Smallest width in px; books grow together to fill the shelf. */
  width: number
  /** Percent of the shelf's height. */
  height: number
}

/** Enough books to cross a wide screen. */
const SHELF = 30

/* The patterns repeat at different lengths, so the shelf looks hand-filled but never changes between renders. */
const CLOTHS: Array<Cloth> = [
  "paper",
  "wine",
  "ink",
  "paper",
  "brass",
  "wine",
  "paper",
  "ink",
  "wine",
]
const WIDTHS = [46, 40, 52, 42, 48, 38, 44]
const HEIGHTS = [88, 96, 80, 92, 100, 84, 94, 78, 90, 86, 97]
const BLANK_WIDTHS = [18, 26, 14, 22]

const at = <T>(list: Array<T>, i: number) => list[i % list.length] as T

/** Records as spines on a shelf: a blank book after every second one, and blanks to fill the rest. */
export function shelfBooks<T>(records: Array<T>): Array<ShelfBook<T>> {
  const slots: Array<T | null> = records.flatMap((r, i) =>
    i % 2 ? [r, null] : [r]
  )
  while (slots.length < SHELF) slots.push(null)
  return slots.map((record, i) => ({
    record,
    cloth: at(CLOTHS, i),
    width: record ? at(WIDTHS, i) : at(BLANK_WIDTHS, i),
    height: at(HEIGHTS, i),
  }))
}
