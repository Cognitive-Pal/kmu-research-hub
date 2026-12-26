import { describe, expect, it } from "vitest"
import {
  checkInvite,
  formatCitation,
  listNames,
  mixNote,
  searchCoAuthorsInput,
} from "@/domain/team"

const team = {
  leadUserId: "lead",
  leadInstituteId: "ins_ipmr",
  placesLeft: 2,
  maxStudents: 20,
}
const s = (over: Partial<Parameters<typeof checkInvite>[0]> = {}) => ({
  userId: "u",
  name: "Name",
  instituteId: "ins_ipmr",
  instituteName: "IPMR",
  inActiveResearch: false,
  alreadyInThisTeam: false,
  ...over,
})

describe("checkInvite", () => {
  it("explains what inviting each student would do", () => {
    expect(checkInvite(s(), team).result).toBe("ready")
    expect(checkInvite(s({ userId: "lead" }), team).result).toBe("is_you")
    expect(checkInvite(s({ inActiveResearch: true }), team).result).toBe(
      "in_other_research"
    )
    expect(
      checkInvite(s({ instituteId: "ins_pic", instituteName: "PIC" }), team)
    ).toEqual({
      result: "cross_institute",
      note: "From PIC. Both institute admins must agree.",
    })
    expect(checkInvite(s(), { ...team, placesLeft: 0 })).toEqual({
      result: "team_full",
      note: "The team is full (20 students).",
    })
  })

  it("names a student already in this team before anything else", () => {
    expect(
      checkInvite(s({ alreadyInThisTeam: true, inActiveResearch: true }), team)
        .result
    ).toBe("already_in_team")
  })
})

describe("searchCoAuthorsInput", () => {
  it("counts letters and digits only", () => {
    const ok = (query: string) =>
      searchCoAuthorsInput.safeParse({ query }).success
    expect(ok("173-0")).toBe(true)
    expect(ok("17-3-")).toBe(false)
  })
})

describe("names and citations", () => {
  it("shortens long name lists", () => {
    expect(listNames(["A"])).toBe("A")
    expect(listNames(["A", "B"])).toBe("A and B")
    expect(listNames(["A", "B", "C"])).toBe("A, B and C")
    expect(
      listNames([
        "Ayesha Khan",
        ...Array.from({ length: 17 }, (_, i) => `S${i}`),
      ])
    ).toBe("Ayesha Khan and 17 others")
  })
  it("cites the first six authors, then et al.", () => {
    const authors = Array.from({ length: 9 }, (_, i) => `Student ${i + 1}`)
    expect(
      formatCitation({
        authors,
        year: 2026,
        title: "Core stability in nurses",
        researchCode: "IPMR-DPT-2026-045",
        instituteName: "IPMR",
      })
    ).toBe(
      "Student 1, Student 2, Student 3, Student 4, Student 5, Student 6, et al. (2026). Core stability in nurses. Research Hub, Khyber Medical University (IPMR). IPMR-DPT-2026-045."
    )
  })
  it("cites a short author list in full and leaves out a missing Research ID", () => {
    expect(
      formatCitation({
        authors: ["Ayesha Khan", "Usman Ali"],
        year: 2019,
        title: "Neck pain in bankers.",
        researchCode: null,
        instituteName: "PIC",
      })
    ).toBe(
      "Ayesha Khan, Usman Ali (2019). Neck pain in bankers. Research Hub, Khyber Medical University (PIC)."
    )
  })
  it("notes mixed programs and batches only when they differ", () => {
    expect(
      mixNote([
        member("Ayesha Khan", "DPT", "2021 to 2026"),
        member("Usman Ali", "DPT", "2021 to 2026"),
      ])
    ).toBeNull()
  })

  it("names the students outside the main program and batch", () => {
    expect(
      mixNote([
        member("Ayesha Khan", "DPT", "2021 to 2026"),
        member("Usman Ali", "DPT", "2021 to 2026"),
        member("Iqra Gul", "BS Occupational Therapy", "2021 to 2026"),
        member("Areeba Zia", "BS Occupational Therapy", "2021 to 2026"),
        member("Sana Javed", "DPT", "2021 to 2026"),
      ])
    ).toEqual({
      title: "This group mixes two programs",
      body: "Iqra Gul and Areeba Zia are in BS Occupational Therapy.",
    })
    expect(
      mixNote([
        member("Maryam Siddiqui", "DPT", "2021 to 2026"),
        member("Hamza Yousaf", "DPT", "2021 to 2026"),
        member("Zara Malik", "BS Cardiac Perfusion", "2022 to 2026"),
      ])
    ).toEqual({
      title: "This group mixes programs and batches",
      body: "Zara Malik is in BS Cardiac Perfusion, 2022 to 2026 batch.",
    })
  })
})

const member = (name: string, programName: string, batch: string) => ({
  name,
  programName,
  batch,
})
