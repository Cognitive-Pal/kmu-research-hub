import { describe, expect, it } from "vitest"
import { checkSheet } from "../sheet-check"
import type { ArchiveField } from "@/domain/archive"

const institute = { code: "IPMR", name: "IPMR institute" }
const MAPPING: Array<ArchiveField | null> = [
  "title",
  "year",
  "studentNames",
  "studentNames",
  "institute",
]
const reg = (n: number) => `2022/KMU/IPMR/PO/${n}`
const sheet = (...rows: Array<Array<string>>) => ({
  rows,
  rowNumbers: rows.map((_, i) => i + 2),
})
const check = (
  rows: Array<Array<string>>,
  opts: Partial<Parameters<typeof checkSheet>[2]> = {}
) => checkSheet(sheet(...rows), MAPPING, { institute, ...opts })

describe("checkSheet", () => {
  it("puts each problem on its cell and says which rows are left out", () => {
    const { checked, rows } = check([
      ["Neck pain in bankers", "2021 - 2025", `Ali, ${reg(1)}`, "", "IPMR"],
      ["", "2020", `Sara, ${reg(2)}`, ""],
      ["Knee pain in cooks", "1985", `Omar, ${reg(3)}`, ""],
      ["Hip pain in runners", "2020", "Huda", "Zoya"],
      ["Back pain in nurses", "2020", "Huda 2020/KMU/IPMR/PO/", ""],
      [
        "Foot pain in guards",
        "2020",
        "Hina, 17301-000001-1",
        `Bilal, ${reg(4)}`,
      ],
      ["Hand pain in clerks", "2020", `Nida, ${reg(5)}`, "", "PIC"],
      ["Head pain in pilots", "2020", reg(6), ""],
      ["Wrist pain in chefs", "2020", `nadia sample. Rabia ${reg(7)}`, ""],
    ])
    expect(checked.map((c) => [c.row, c.state, c.problems])).toEqual([
      [2, "ok", {}],
      [
        3,
        "out",
        {
          0: {
            text: "The title is missing, so this row is left out.",
            out: true,
          },
        },
      ],
      [
        4,
        "out",
        {
          1: {
            text: "This is not a year from 1990 to this year, so this row is left out.",
            out: true,
          },
        },
      ],
      [
        5,
        "out",
        {
          2: {
            text: "No author has a CNIC or registration number, so this row is left out. Add one for any author.",
            out: true,
          },
        },
      ],
      [
        6,
        "out",
        {
          2: {
            text: "The registration number has no last part and no author has another number, so this row is left out.",
            out: true,
          },
        },
      ],
      [
        7,
        "check",
        {
          2: {
            text: "This CNIC does not have 13 digits. The thesis is not linked by it.",
            out: false,
          },
        },
      ],
      [
        8,
        "out",
        {
          4: {
            text: "This names another institute, so this row is left out.",
            out: true,
          },
        },
      ],
      [
        9,
        "check",
        {
          2: {
            text: "There is no author here. Check that the names are not typed in the title.",
            out: false,
          },
        },
      ],
      [
        10,
        "check",
        {
          2: {
            text: "This may be two people. Put ; between their names.",
            out: false,
          },
        },
      ],
    ])
    // Another institute's row is sent, so the server lists it as left out.
    expect(rows.map((r) => r.row)).toEqual([2, 7, 8, 9, 10])
  })

  it("follows a correction", () => {
    const rows = [["Hip pain in runners", "2020", "Huda", "Zoya"]]
    const fixed = check(rows, { edits: { 2: { 3: `Zoya, ${reg(8)}` } } })
    expect(fixed.checked[0]).toMatchObject({ state: "ok", problems: {} })
    expect(fixed.checked[0]!.cells[3]).toBe(`Zoya, ${reg(8)}`)
    expect(fixed.rows).toHaveLength(1)
  })

  it("imports one copy of a repeated title, the first unless another is chosen", () => {
    const rows = [
      ["Neck pain in bankers", "2020", `Ali, ${reg(1)}`, ""],
      ["Neck pain in Bankers.", "2021", `Ali, ${reg(1)}`, ""],
    ]
    const first = check(rows)
    expect(first.dropped).toEqual([3])
    const p = first.checked[1]!.problems[0]!
    expect(p).toMatchObject({
      text: "Row 2 has the same title, so this row is left out.",
      out: true,
      go: { row: 2, col: 0 },
    })
    const other = check(rows, { keep: { [p.copyKey!]: 3 } })
    expect(other.rows.map((r) => r.row)).toEqual([3])
    expect(other.checked[0]!.problems[0]!.text).toBe(
      "Row 3 has the same title, so this row is left out."
    )
  })

  it("marks one registration number given to two people, however it is written", () => {
    const { checked } = check([
      ["Neck pain in bankers", "2020", `Ali, ${reg(16)}`, `Omar, ${reg(1)}`],
      ["Hip pain in runners", "2020", "Sara, 2022/kmu/ipmr/p&o/16", ""],
      ["Foot pain in guards", "2020", "OMAR, 2022/KMU/IPMR/PO/01", ""],
    ])
    expect(checked.map((c) => c.problems)).toEqual([
      {
        2: {
          text: "Sara in row 3 has the same registration number. One of them is wrong.",
          out: false,
          go: { row: 3, col: 2 },
        },
      },
      {
        2: {
          text: "Ali in row 2 has the same registration number. One of them is wrong.",
          out: false,
          go: { row: 2, col: 2 },
        },
      },
      {},
    ])
  })
})
