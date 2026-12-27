import { describe, expect, it } from "vitest"
import {
  archiveRow,
  fileChecks,
  guessArchiveColumn,
  guessArchiveColumns,
  matchProgram,
  namesOtherInstitute,
  splitCnics,
} from "@/domain/archive"

describe("guessArchiveColumn", () => {
  it.each([
    ["Thesis Title", "title"],
    ["Name of Student", "studentNames"],
    ["Supervisor", "supervisorName"],
    ["Supervisor name", "supervisorName"],
    ["Degree", "program"],
    ["Key words", "keywords"],
    ["Year", "year"],
    ["Abstract", "abstract"],
    ["PDF file", "pdfFileName"],
    ["Institute", "institute"],
    ["Student CNIC", "studentCnics"],
    ["CNIC / B-Form", "studentCnics"],
    ["Supervisor CNIC", "supervisorCnics"],
    ["Author name, CNIC, registration number", "studentNames"],
  ])("maps %s to %s", (header, field) => {
    expect(guessArchiveColumn(header)).toEqual({ field })
  })

  it("leaves Session unmatched with a hint to map it to Year by hand", () => {
    expect(guessArchiveColumn("Session")).toEqual({
      field: null,
      hint: "If this column holds the year, match it to Year by hand.",
    })
  })

  it("leaves unknown columns unmatched", () => {
    expect(guessArchiveColumn("Serial no.")).toEqual({ field: null })
  })
})

describe("guessArchiveColumns", () => {
  it("matches each field at most once, first column wins", () => {
    expect(guessArchiveColumns(["Title", "Thesis title", "Year"])).toEqual([
      "title",
      null,
      "year",
    ])
  })
})

describe("archiveRow", () => {
  const ok = { title: "Neck pain in bankers", year: "2019" }

  it("coerces the year and splits keywords into at most 10", () => {
    const row = archiveRow.parse({
      ...ok,
      keywords: "a; b, c;; d,e,f,g,h,i,j,k,l",
    })
    expect(row.year).toBe(2019)
    expect(row.keywords).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
      "g",
      "h",
      "i",
      "j",
    ])
  })

  it("drops blank optional cells", () => {
    expect(archiveRow.parse({ ...ok, abstract: "  " })).toEqual({
      title: "Neck pain in bankers",
      year: 2019,
      keywords: [],
      studentCnics: [],
      supervisorCnics: [],
    })
  })

  it("refuses short titles and years outside 1990 to this year", () => {
    expect(archiveRow.safeParse({ ...ok, title: "Neck" }).success).toBe(false)
    expect(archiveRow.safeParse({ ...ok, year: "1989" }).success).toBe(false)
    const next = new Date().getFullYear() + 1
    expect(archiveRow.safeParse({ ...ok, year: `${next}` }).success).toBe(false)
  })
})

describe("splitCnics", () => {
  it.each([
    ["ALI KHAN, 17301-0000001-1", "ALI KHAN", ["1730100000011"]],
    [
      "Ali 1730100000011; Sara, 14203_0000002-2",
      "Ali; Sara",
      ["1730100000011", "1420300000022"],
    ],
    ["Ali CNIC: 17301-0000001-1", "Ali", ["1730100000011"]],
    ["Ali, 2021/KMU/IPMR/PO/13", "Ali, 2021/KMU/IPMR/PO/13", []],
  ])("takes the CNICs out of %s", (cell, text, cnics) => {
    expect(splitCnics(cell)).toEqual({ text, cnics })
  })
})

describe("matchProgram", () => {
  const programs = [
    { id: "prg_dpt", code: "DPT", name: "Doctor of Physical Therapy" },
  ]

  it("matches by code or name, ignoring case", () => {
    expect(matchProgram("dpt", programs)).toBe("prg_dpt")
    expect(matchProgram(" doctor of physical therapy ", programs)).toBe(
      "prg_dpt"
    )
    expect(matchProgram("MS Physio", programs)).toBeNull()
  })
})

describe("namesOtherInstitute", () => {
  const ipmr = { code: "IPMR", name: "Institute of Physical Medicine" }

  it("accepts blank cells and this institute by code or name, with or without a city", () => {
    for (const label of [
      "",
      " ",
      "ipmr",
      "IPMR, Peshawar",
      "institute of physical medicine",
    ])
      expect(namesOtherInstitute(label, ipmr)).toBe(false)
  })

  it("flags any other institute", () => {
    expect(namesOtherInstitute("PIC", ipmr)).toBe(true)
    expect(namesOtherInstitute("Peshawar Institute of Cardiology", ipmr)).toBe(
      true
    )
  })
})

describe("fileChecks", () => {
  it("reports missing and bad years, duplicate titles, unknown programs and other institutes by spreadsheet row", () => {
    const rows = [
      {
        title: "Neck pain in bankers",
        year: "2019",
        program: "DPT",
        institute: "IPMR",
      },
      { title: "Back pain in drivers", year: "" },
      { title: "Neck pain in Bankers.", year: "1985" },
      {
        title: "Knee pain",
        year: "twenty",
        program: "MS Physio",
        institute: "PIC",
      },
      {
        title: "Hip pain",
        year: "2020",
        program: "ms physio",
        studentCnics: "17301-0000001-1; 1.73E+12",
      },
    ]
    expect(
      fileChecks(rows, {
        programs: [{ id: "prg_dpt", code: "DPT", name: "DPT" }],
        institute: { code: "IPMR", name: "IPMR institute" },
      })
    ).toEqual({
      missingYear: [3],
      badYear: [4, 5],
      badCnic: [6],
      duplicateTitles: [
        {
          key: "neck pain bankers",
          title: "Neck pain in bankers",
          rows: [2, 4],
        },
      ],
      unknownPrograms: ["MS Physio"],
      otherInstitute: [5],
    })
  })
})
