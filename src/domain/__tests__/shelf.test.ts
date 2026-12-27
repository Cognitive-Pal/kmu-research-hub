import { describe, expect, it } from "vitest"
import { shelfBooks } from "@/domain/shelf"

describe("shelfBooks", () => {
  it("keeps every record in order with a blank after each second one", () => {
    const books = shelfBooks(["a", "b", "c"])
    expect(books.slice(0, 4).map((b) => b.record)).toEqual([
      "a",
      "b",
      null,
      "c",
    ])
    expect(books.filter((b) => b.record)).toHaveLength(3)
  })

  it("fills an empty or short shelf with blank books", () => {
    expect(shelfBooks([])).toHaveLength(30)
    expect(shelfBooks(["a"])).toHaveLength(30)
  })

  it("gives the same shelf every time", () => {
    expect(shelfBooks([1, 2, 3])).toEqual(shelfBooks([1, 2, 3]))
  })
})
