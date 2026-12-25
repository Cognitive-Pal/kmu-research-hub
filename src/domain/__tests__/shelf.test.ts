import { describe, expect, it } from "vitest"
import { SHELF_SIZE, emptyShelf, shelfSpines } from "@/domain/shelf"

const record = (n: number, year: number | null = 2020 + n) => ({
  id: `res_${n}`,
  title: `Title ${n}`,
  year,
})

describe("shelfSpines", () => {
  it("keeps the newest records up to the shelf size", () => {
    const spines = shelfSpines(Array.from({ length: 20 }, (_, i) => record(i)))
    expect(spines).toHaveLength(SHELF_SIZE)
    expect(spines[0]?.record.id).toBe("res_0")
  })

  it("leans only the last book", () => {
    const spines = shelfSpines([record(1), record(2), record(3)])
    expect(spines.map((s) => s.kind)).toEqual(["binding", "ink", "lean"])
  })

  it("draws a single book upright", () => {
    expect(shelfSpines([record(1)])[0]?.kind).toBe("binding")
  })

  it("gives every book the same size on every render", () => {
    const a = shelfSpines([record(1), record(2)])
    const b = shelfSpines([record(1), record(2)])
    expect(a.map((s) => [s.width, s.height])).toEqual(
      b.map((s) => [s.width, s.height])
    )
    for (const s of a) {
      expect(s.width).toBeGreaterThanOrEqual(34)
      expect(s.height).toBeLessThanOrEqual(98)
    }
  })

  it("leaves the year off a record without one", () => {
    expect(shelfSpines([record(1, null)])[0]?.year).toBe("")
  })

  it("draws nothing for an empty library", () => {
    expect(shelfSpines([])).toEqual([])
  })
})

describe("emptyShelf", () => {
  it("fills a whole shelf with outlines in the same sizes as real books", () => {
    const outlines = emptyShelf()
    const books = shelfSpines(
      Array.from({ length: SHELF_SIZE }, (_, i) => record(i))
    )
    expect(outlines.map((o) => [o.width, o.height])).toEqual(
      books.map((b) => [b.width, b.height])
    )
  })

  it("leans only the last outline", () => {
    expect(emptyShelf().map((o) => o.lean)).toEqual([
      ...Array<boolean>(SHELF_SIZE - 1).fill(false),
      true,
    ])
  })
})
