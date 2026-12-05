import { describe, expect, it } from "vitest"
import {
  checkInvites,
  formatCitation,
  listNames,
  mixNote,
  splitNumbers,
} from "@/domain/team"

const s = (
  over: Partial<Parameters<typeof checkInvites>[0]["found"][number]>
) => ({
  userId: "u",
  enrollmentNo: "N",
  name: "Name",
  instituteId: "ins_ipmr",
  instituteName: "IPMR",
  inActiveResearch: false,
  alreadyInThisTeam: false,
  programName: "DPT",
  batch: "2021 to 2026",
  ...over,
})

describe("checkInvites", () => {
  it("explains each number and stops at the team limit", () => {
    const found = [
      s({ userId: "u1", enrollmentNo: "21-IPMR-0150", name: "Usman Ali" }),
      s({ userId: "u3", enrollmentNo: "21-IPMR-0152", inActiveResearch: true }),
      s({
        userId: "u4",
        enrollmentNo: "22-PIC-0042",
        instituteId: "ins_pic",
        instituteName: "PIC",
      }),
      s({ userId: "u5", enrollmentNo: "21-IPMR-0153" }),
      s({ userId: "lead", enrollmentNo: "21-IPMR-0147" }),
    ]
    const r = checkInvites({
      leadUserId: "lead",
      leadInstituteId: "ins_ipmr",
      placesLeft: 2,
      maxStudents: 20,
      numbers: [
        "21-IPMR-0150",
        "21-ipmr-0150",
        "21-IPMR-0152",
        "22-PIC-0042",
        "21-IPMR-0153",
        "99-X-1",
        "21-IPMR-0147",
      ],
      found,
    })
    expect(r.map((x) => x.result)).toEqual([
      "ready",
      "in_other_research",
      "cross_institute",
      "team_full",
      "not_found",
      "is_you",
    ])
    expect(r[0]).toMatchObject({ name: "Usman Ali", note: "Ready to invite." })
    expect(r[2]?.note).toBe("From PIC. Both institute admins must agree.")
    expect(r[3]?.note).toBe("The team is full (20 students).")
  })

  it("names a student already in this team before anything else", () => {
    const r = checkInvites({
      leadUserId: "lead",
      leadInstituteId: "ins_ipmr",
      placesLeft: 5,
      maxStudents: 20,
      numbers: ["21-IPMR-0150"],
      found: [
        s({
          enrollmentNo: "21-IPMR-0150",
          alreadyInThisTeam: true,
          inActiveResearch: true,
        }),
      ],
    })
    expect(r[0]?.result).toBe("already_in_team")
  })

  it("prefers the lead's institute when two institutes share a number", () => {
    const r = checkInvites({
      leadUserId: "lead",
      leadInstituteId: "ins_ipmr",
      placesLeft: 5,
      maxStudents: 20,
      numbers: ["0150"],
      found: [
        s({ userId: "ipmr", enrollmentNo: "0150", name: "Usman Ali" }),
        s({ userId: "pic", enrollmentNo: "0150", instituteId: "ins_pic" }),
      ],
    })
    expect(r[0]).toMatchObject({ result: "ready", name: "Usman Ali" })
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

describe("splitNumbers", () => {
  it("reads one number per line, commas, tabs or a pasted Excel column", () => {
    expect(
      splitNumbers("21-IPMR-0150\n 21-IPMR-0152 ,22-PIC-0042\t\r\n\n")
    ).toEqual(["21-IPMR-0150", "21-IPMR-0152", "22-PIC-0042"])
  })
})
