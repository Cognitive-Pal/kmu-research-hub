import { describe, expect, it } from "vitest"
import {
  formatCitation,
  libraryQuery,
  pageList,
  pdfFileName,
  prefixQuery,
  splitNames,
  yearBuckets,
  yearRanges,
} from "../library"

describe("libraryQuery", () => {
  it("accepts an empty search and keeps only known sorts", () => {
    expect(libraryQuery.parse({})).toEqual({})
    expect(() => libraryQuery.parse({ sort: "random" })).toThrow()
  })

  it("trims the query and drops an empty one", () => {
    expect(libraryQuery.parse({ q: "  pain " }).q).toBe("pain")
    expect(libraryQuery.parse({ q: "   " }).q).toBeUndefined()
  })
})

describe("year buckets", () => {
  it("lists the last six years, then two older ranges", () => {
    expect(yearBuckets(2026).map((b) => [b.value, b.label])).toEqual([
      ["2026", "2026"],
      ["2025", "2025"],
      ["2024", "2024"],
      ["2023", "2023"],
      ["2022", "2022"],
      ["2021", "2021"],
      ["2015-2020", "2015 to 2020"],
      ["1990-2014", "Before 2015"],
    ])
  })

  it("turns chosen values into year ranges and ignores junk", () => {
    expect(yearRanges(["2024", "2015-2020", "abc"])).toEqual([
      { from: 2024, to: 2024 },
      { from: 2015, to: 2020 },
    ])
  })
})

describe("formatCitation", () => {
  it("writes a Vancouver-style thesis reference", () => {
    expect(
      formatCitation({
        authors: ["Hira Shah"],
        title:
          "Reliability of the Urdu version of the Oswestry Disability Index",
        programCode: "DPT",
        city: "Peshawar",
        year: 2021,
      })
    ).toBe(
      "Shah H. Reliability of the Urdu version of the Oswestry Disability Index [DPT thesis]. Peshawar: Khyber Medical University; 2021."
    )
  })

  it("lists several authors and leaves out what is unknown", () => {
    expect(
      formatCitation({
        authors: ["Muhammad Ali Khan", "Sana Javed"],
        title: "Neck pain in bankers.",
        programCode: null,
        city: "Peshawar",
        year: null,
      })
    ).toBe(
      "Khan MA, Javed S. Neck pain in bankers [thesis]. Peshawar: Khyber Medical University."
    )
  })
})

describe("names and file names", () => {
  it("splits archive student names on commas, semicolons and 'and'", () => {
    expect(splitNames("Hira Shah; Ali Khan and Sana Javed, ")).toEqual([
      "Hira Shah",
      "Ali Khan",
      "Sana Javed",
    ])
    expect(splitNames(null)).toEqual([])
  })

  it("names the PDF after the Research ID and a short title slug", () => {
    expect(
      pdfFileName("IPMR-DPT-2020-018", "Reliability of the Urdu ODI!")
    ).toBe("IPMR-DPT-2020-018-reliability-of-the-urdu-odi.pdf")
    expect(pdfFileName(null, "x".repeat(80))).toBe(
      `KMU-archive-${"x".repeat(60)}.pdf`
    )
  })
})

describe("pageList", () => {
  it("shows the ends and the neighbours of the current page", () => {
    expect(pageList(1, 1)).toEqual([1])
    expect(pageList(1, 63)).toEqual([1, 2, "…", 63])
    expect(pageList(5, 63)).toEqual([1, "…", 4, 5, 6, "…", 63])
    expect(pageList(3, 4)).toEqual([1, 2, 3, 4])
  })
})

describe("prefixQuery", () => {
  it("matches the last word as a prefix, so partial typing finds titles", () => {
    expect(prefixQuery("physio")).toBe("physio:*")
    expect(prefixQuery("grip stren")).toBe("grip & stren:*")
  })
  it("keeps only letters and digits, so tsquery syntax cannot be injected", () => {
    expect(prefixQuery("knee & (pain) | !rehab:*")).toBe(
      "knee & pain & rehab:*"
    )
    expect(prefixQuery("Covid-19 vaccine")).toBe("covid & 19 & vaccine:*")
  })
  it("returns null when nothing searchable is left", () => {
    expect(prefixQuery("  &!  ")).toBeNull()
  })
  it("caps the number of words", () => {
    expect(prefixQuery("a b c d e f g h i j k l")).toBe(
      "a & b & c & d & e & f & g & h:*"
    )
  })
})
