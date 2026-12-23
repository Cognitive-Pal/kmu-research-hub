import { describe, expect, it } from "vitest"
import {
  NO_CITY,
  assignCodes,
  codeFromShortName,
  parseInstituteList,
} from "../institute-list"
import { isValidCode } from "../text"
import published from "../../../docs/kmu-institutes.md?raw"

const sample = `# KMU institutes

## Constituent institutes (2)

|   # | Short name    | Institute                                | City   |
| --: | ------------- | ---------------------------------------- | ------ |
|   1 | IHS-Swat      | KMU Institute of Health Sciences, Swat   | Swat   |
|   2 | IHPER         | KMU Institute of Health Professions      | –      |

## Affiliated institutes: public (2)

|   # | Short name | Institute                | City  |
| --: | ---------- | ------------------------ | ----- |
|   1 | GCN        | Govt. College of Nursing | Bannu |
|   2 | GCN        | Govt. College of Nursing | Kohat |

## Affiliated institutes: private (1)

|   # | Short name | Institute     | City  |
| --: | ---------- | ------------- | ----- |
|   1 | RCNH       | Rifah College | Swatg |

## BS programs

|   # | Program | Institutes |
| --: | ------- | ---------- |
|   1 | BSN     | 40         |
`

describe("parseInstituteList", () => {
  it("reads the three institute tables and nothing else", () => {
    expect(parseInstituteList(sample)).toEqual([
      {
        name: "KMU Institute of Health Sciences, Swat",
        shortName: "IHS-Swat",
        status: "constituent",
        city: "Swat",
      },
      {
        name: "KMU Institute of Health Professions",
        shortName: "IHPER",
        status: "constituent",
        city: NO_CITY,
      },
      {
        name: "Govt. College of Nursing, Bannu",
        shortName: "GCN",
        status: "affiliated",
        city: "Bannu",
      },
      {
        name: "Govt. College of Nursing, Kohat",
        shortName: "GCN",
        status: "affiliated",
        city: "Kohat",
      },
      {
        name: "Rifah College",
        shortName: "RCNH",
        status: "affiliated",
        city: "Swat",
      },
    ])
  })
})

describe("assignCodes", () => {
  it("keeps short names that fit, then cuts and numbers the rest, avoiding taken codes", () => {
    const rows = parseInstituteList(sample)
    expect(assignCodes(rows, ["RCNH"]).map((r) => r.code)).toEqual([
      "IHSSWAT",
      "IHPER",
      "GCN",
      "GCN2",
      "RCNH2",
    ])
  })

  it("makes a code from a short name with other characters, or a generic one", () => {
    expect(codeFromShortName("IHS-D.I.Khan")).toBe("IHSDIKHAN")
    expect(codeFromShortName("GI(A")).toBe("GIA")
    expect(codeFromShortName("-")).toBeNull()
    const [long] = assignCodes(
      [
        {
          name: "x",
          shortName: "IHS-D.I.Khan",
          status: "constituent",
          city: "y",
        },
      ],
      []
    )
    expect(long?.code).toBe("IHSDIKHA")
  })
})

describe("the published list", () => {
  const list = parseInstituteList(published)

  it("holds 24 constituent and 255 affiliated institutes, each with its own name and a valid, unique code", () => {
    expect(list.filter((r) => r.status === "constituent")).toHaveLength(24)
    expect(list.filter((r) => r.status === "affiliated")).toHaveLength(255)
    expect(new Set(list.map((r) => r.name.toLowerCase())).size).toBe(279)
    const codes = assignCodes(list, []).map((r) => r.code)
    expect(codes.every(isValidCode)).toBe(true)
    expect(new Set(codes).size).toBe(279)
  })
})
