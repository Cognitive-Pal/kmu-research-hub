import { describe, expect, it } from "vitest"
import { batchRows, droppedCopies, sheetRows } from "../archive-rows"

describe("sheetRows", () => {
  it("reads each matched column into its field and ignores skipped ones", () => {
    expect(
      sheetRows(
        { rows: [["1", "Neck pain in bankers", "2019"]], rowNumbers: [2] },
        [null, "title", "year"]
      )
    ).toEqual([
      {
        row: 2,
        title: "Neck pain in bankers",
        year: "2019",
      },
    ])
  })

  it("joins author columns, keeps spreadsheet row numbers and applies corrections", () => {
    const sheet = {
      rows: [
        ["Neck pain", "Ali", "", "Sara"],
        ["Back pain", "", "", ""],
      ],
      rowNumbers: [2, 16],
    }
    const names = "studentNames" as const
    expect(
      sheetRows(sheet, ["title", names, names, names], {
        16: { 2: "Omar" },
      })
    ).toEqual([
      { row: 2, title: "Neck pain", studentNames: "Ali; Sara" },
      { row: 16, title: "Back pain", studentNames: "Omar" },
    ])
  })
})

describe("batchRows", () => {
  it("keeps valid rows with their spreadsheet row number and lists the rest", () => {
    const { rows, invalid, noNumbers } = batchRows([
      {
        row: 6,
        title: "Shoulder pain in cooks",
        year: "2021",
        studentNames: "Ali",
      },
      {
        row: 2,
        title: "Neck pain in bankers",
        year: "2019",
        keywords: "neck; bank",
        studentRegNos: "2019/KMU/IPMR/PO/1",
      },
      { row: 3, title: "Back pain in drivers", year: "" },
      { row: 4, title: "Knee", year: "2020" },
      {
        row: 5,
        title: "Hip pain in runners",
        year: "2021",
        studentCnics: "17301-0000001-1",
      },
    ])
    expect(rows.map((r) => [r.row, r.title])).toEqual([
      [2, "Neck pain in bankers"],
      [5, "Hip pain in runners"],
    ])
    expect(rows[0]!.keywords).toEqual(["neck", "bank"])
    expect(invalid).toEqual([3, 4])
    expect(noNumbers).toEqual([6])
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

  it("keeps the first copy when the chosen one no longer has the title", () => {
    expect([...droppedCopies(groups, { b: 7 })].sort()).toEqual([4, 5, 9])
  })
})
