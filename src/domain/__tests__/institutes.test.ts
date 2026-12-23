import { describe, expect, it } from "vitest"
import {
  addInstituteInput,
  formatRequestRef,
  instituteRequestInput,
  setupChecklist,
  validateRules,
} from "@/domain/institutes"
import { DEFAULT_RULES } from "@/domain/rules"

const request = {
  name: "Swat College of Rehabilitation Sciences",
  code: "SCRS",
  status: "affiliated",
  city: "Mingora",
  head: { name: "Prof. Imran Khan", designation: "Principal" },
  focal: {
    name: "Hina Afridi",
    email: "hina@example.com",
    mobile: "0301-2345678",
  },
  programs: [
    { name: "Doctor of Physical Therapy", code: "DPT", level: "undergraduate" },
  ],
  letterFileId: "fil_1",
  turnstileToken: "t",
}

describe("institutes domain", () => {
  it("formats request references", () => {
    expect(formatRequestRef(2026, 7)).toBe("REQ-2026-0007")
  })

  it("needs an affiliation number for affiliated institutes and unique program codes", () => {
    expect(instituteRequestInput.safeParse(request).success).toBe(false)
    expect(
      instituteRequestInput.safeParse({
        ...request,
        affiliationNumber: "KMU/AFF/2019/12",
      }).success
    ).toBe(true)
    expect(
      instituteRequestInput.safeParse({
        ...request,
        affiliationNumber: "x",
        programs: [request.programs[0], request.programs[0]],
      }).success
    ).toBe(false)
  })

  it("needs a password of at least 8 characters for the focal person, not their email or name", () => {
    const add = {
      name: "Institute of Public Health and Social Sciences",
      code: "IPHSS",
      status: "constituent",
      city: "Peshawar",
      focal: { name: "Bilal Hussain", email: "bilal@example.com" },
    }
    const issue = (password: string) =>
      addInstituteInput.safeParse({ ...add, focal: { ...add.focal, password } })
        .error?.issues[0]
    expect(issue("short")).toMatchObject({ path: ["focal", "password"] })
    expect(issue("bilal@example.com")?.message).toBe(
      "Do not use their email or name as the password."
    )
    expect(issue("Peshawar-2026")).toBeUndefined()
  })

  it("adds an institute without a focal person, who can be added later", () => {
    const { focal: _, ...bare } = {
      name: "Ayub Medical College",
      code: "AMC",
      status: "affiliated",
      city: "Abbottabad",
      focal: null,
    }
    expect(addInstituteInput.safeParse(bare).success).toBe(true)
  })

  it("allows going live only when the required items are done", () => {
    const c = {
      profileComplete: true,
      activePrograms: 2,
      supervisors: 0,
      archiveRecords: 0,
    }
    // Faculty register themselves, so none are needed to go live.
    expect(setupChecklist(c).canGoLive).toBe(true)
    expect(setupChecklist({ ...c, activePrograms: 0 }).canGoLive).toBe(false)
    expect(setupChecklist({ ...c, profileComplete: false }).canGoLive).toBe(
      false
    )
    expect(setupChecklist(c).items.find((i) => i.key === "archive")).toEqual({
      key: "archive",
      done: false,
      required: false,
    })
  })

  it("rejects rules where the block limit is not above the warning", () => {
    expect(validateRules(DEFAULT_RULES)).toEqual({})
    expect(validateRules({ ...DEFAULT_RULES, blockAt: 50 })).toHaveProperty(
      "blockAt"
    )
  })
})
