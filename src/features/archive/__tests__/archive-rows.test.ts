import { describe, expect, it } from "vitest"
import { batchRows, droppedCopies, sheetRows } from "../archive-rows"

describe("sheetRows", () => {
  it("reads each matched column into its field and ignores skipped ones", () => {
    expect(
      sheetRows(
        [["1", "Neck pain in bankers", "2019"]],
        [null, "title", "year"]
      )
    ).toEqual([{ title: "Neck pain in bankers", year: "2019" }])
  })
})

describe("batchRows", () => {
  it("keeps valid rows with their spreadsheet row number and lists the rest", () => {
    const { rows, invalid } = batchRows([
      { title: "Neck pain in bankers", year: "2019", keywords: "neck; bank" },
      { title: "Back pain in drivers", year: "" },
      { title: "Knee", year: "2020" },
      { title: "Hip pain in runners", year: "2021" },
    ])
    expect(rows.map((r) => [r.row, r.title])).toEqual([
      [2, "Neck pain in bankers"],
      [5, "Hip pain in runners"],
    ])
    expect(rows[0]!.keywords).toEqual(["neck", "bank"])
    expect(invalid).toEqual([3, 4])
  })
})

describe("droppedCopies", () => {
  const groups = [
    { key: "a", rows: [2, 5, 9] },
    { key: "b", rows: [3, 4] },
  ]

  it("keeps the first copy unless another is chosen", () => {
    expect([...droppedCopies(groups, { b: 4 })].sort()).toEqual([3, 5, 9])
  })
})
