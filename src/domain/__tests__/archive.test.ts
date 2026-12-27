import { describe, expect, it } from "vitest"
import {
  archiveRow,
  guessArchiveColumn,
  guessArchiveColumns,
  hasAuthorNumber,
  matchProgram,
  missingColumns,
  namesOtherInstitute,
  readYear,
  regNoKey,
  splitPeople,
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
    ["Author registration number", "studentRegNos"],
    ["Institute Name", "institute"],
    ["Institute status", null],
    ["Program Level", null],
    ["Father name", null],
    ["Session", null],
    ["Serial no.", null],
  ])("maps %s to %s", (header, field) => {
    expect(guessArchiveColumn(header)).toBe(field)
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

  it("matches every column of one heading to the students, and the batch to Year", () => {
    const author = "Author name, CNIC, registration number"
    expect(
      guessArchiveColumns(["Program Level", "Batch", "Title", author, author])
    ).toEqual([null, "year", "title", "studentNames", "studentNames"])
    expect(guessArchiveColumns(["Author 1", "Author 2", "Name"])).toEqual([
      "studentNames",
      "studentNames",
      null,
    ])
  })

  it("keeps co-author columns with the authors", () => {
    expect(
      guessArchiveColumns(["Author", "Co-author 1", "Co-author 2"])
    ).toEqual(["studentNames", "studentNames", "studentNames"])
  })

  it("prefers a Year column to the batch", () => {
    expect(guessArchiveColumns(["Batch", "Year"])).toEqual([null, "year"])
  })
})

describe("readYear", () => {
  it.each([
    ["2019", 2019],
    ["2021 - 2025", 2025],
    ["2020 -2024", 2024],
    ["2021-25", 2025],
  ])("reads %s as %i", (cell, year) => {
    expect(readYear(cell)).toBe(year)
  })
  it("reads anything else as no year", () => {
    expect(readYear("")).toBeNaN()
    expect(readYear("twenty")).toBeNaN()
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
      studentRegNos: [],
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

describe("splitPeople", () => {
  const C = "1730100000011"
  it.each([
    [
      "ALI KHAN, 17301-0000001-1, 2020/KMU/IPMR/PO/13",
      "ALI KHAN",
      [C],
      ["2020/KMU/IPMR/PO/13"],
    ],
    [
      "ALI ,17301-0000001-1. 2020/KMU/IPMR/PO/07",
      "ALI",
      [C],
      ["2020/KMU/IPMR/PO/7"],
    ],
    [
      "Ali khan 1730100000011 2022/kmu/ipmr/p&o/01",
      "Ali khan",
      [C],
      ["2022/KMU/IPMR/PO/1"],
    ],
    [
      "Ali ,2022/KMU/IPMR/P&O/05,1730100000011 ",
      "Ali",
      [C],
      ["2022/KMU/IPMR/PO/5"],
    ],
    [
      "2.Ali Khan, /2022/KMU/IPMR/P&O/ 08 CNIC: 17301-0000001-1",
      "Ali Khan",
      [C],
      ["2022/KMU/IPMR/PO/8"],
    ],
    [
      "Ali Khan/ 2022/KMU/IPMR/p&o / 12 CNIC: 17301-0000001-1",
      "Ali Khan",
      [C],
      ["2022/KMU/IPMR/PO/12"],
    ],
    [
      "Ali\nCNIC: 17301-0000001-1\nRegistration: 2022/KMU/IPMR/AUD/08",
      "Ali",
      [C],
      ["2022/KMU/IPMR/AUD/8"],
    ],
    [
      "Ali 1730100000011; Sara, 14203_0000002-2",
      "Ali; Sara",
      [C, "1420300000022"],
      [],
    ],
    ["Dr. Farah, Sara", "Dr. Farah, Sara", [], []],
    ["not provided", "", [], []],
  ])("splits %j", (cell, names, cnics, regNos) => {
    expect(splitPeople(cell)).toEqual({
      names,
      cnics,
      regNos,
      badCnic: false,
      badRegNo: false,
    })
  })

  it("keeps numbers typed wrong out of the names and reports them", () => {
    expect(splitPeople("Ali, 17301-000001-1")).toMatchObject({
      names: "Ali",
      cnics: [],
      badCnic: true,
    })
    expect(splitPeople("Sana khan. 2020/kmu/IPMR/P&o/")).toMatchObject({
      names: "Sana khan",
      regNos: [],
      badRegNo: true,
    })
    expect(
      splitPeople("Sample 17301-0000001-1 2020/kmu/IPMR/P&O/")
    ).toMatchObject({ names: "Sample", cnics: [C], badRegNo: true })
  })
})

describe("regNoKey", () => {
  it("ignores case, spaces, separators, P&O and leading zeros", () => {
    for (const v of [
      "2020/kmu/IPMR/P&O/05",
      "2020-KMU-IPMR-PO-5",
      " 2020 / KMU/IPMR/p & o/ 05",
    ])
      expect(regNoKey(v)).toBe("2020/KMU/IPMR/PO/5")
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
    expect(
      matchProgram("BS P&O", [{ id: "prg_po", code: "BSPO", name: "P and O" }])
    ).toBe("prg_po")
  })
})

describe("namesOtherInstitute", () => {
  const ipmr = { code: "IPMR", name: "Institute of Physical Medicine" }

  it("accepts blank cells and this institute by code or name, with or without a city", () => {
    for (const label of [
      "",
      " ",
      "ipmr",
      "IPM&R",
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

describe("missingColumns", () => {
  it("names what no heading gives; any author column will do", () => {
    expect(missingColumns(["title", "year", "studentCnics"])).toEqual([])
    expect(missingColumns([null, "title"])).toEqual([
      "the year or batch",
      "the authors",
    ])
  })
})

describe("hasAuthorNumber", () => {
  const none = { studentCnics: [], studentRegNos: [] }
  it("needs one full number of any author", () => {
    expect(hasAuthorNumber({ ...none, studentNames: "Ali; Sara" })).toBe(false)
    expect(
      hasAuthorNumber({ ...none, studentNames: "Ali 2020/KMU/IPMR/PO/" })
    ).toBe(false)
    expect(
      hasAuthorNumber({ ...none, studentNames: "Ali; Sara 2020/KMU/IPMR/PO/3" })
    ).toBe(true)
    expect(hasAuthorNumber({ ...none, studentCnics: ["1730100000011"] })).toBe(
      true
    )
  })
})
