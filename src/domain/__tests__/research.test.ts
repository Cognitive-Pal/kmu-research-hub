import { describe, expect, it } from "vitest"
import {
  canTransition,
  formatResearchId,
  isVerified,
  researchInput,
} from "@/domain/research"
import { DEFAULT_RULES } from "@/domain/rules"

describe("research domain", () => {
  it("counts approved and archived research as verified", () => {
    expect(isVerified({ stage: "accepted", source: "submitted" })).toBe(false)
    expect(isVerified({ stage: "title_approved", source: "submitted" })).toBe(
      true
    )
    expect(isVerified({ stage: "completed", source: "archive" })).toBe(true)
  })
  it("formats Research IDs with at least three digits", () => {
    expect(formatResearchId("IPMR", "DPT", 2026, 45)).toBe("IPMR-DPT-2026-045")
    expect(formatResearchId("IPMR", "DPT", 2026, 1045)).toBe(
      "IPMR-DPT-2026-1045"
    )
  })
  it("allows only the defined stage changes", () => {
    expect(canTransition("draft", "awaiting_supervisor")).toBe(true)
    expect(canTransition("awaiting_supervisor", "accepted")).toBe(true)
    expect(canTransition("awaiting_supervisor", "draft")).toBe(true) // declined or withdrawn request
    expect(canTransition("accepted", "title_approved")).toBe(true)
    expect(canTransition("revision", "accepted")).toBe(true) // student resends after revision
    expect(canTransition("title_approved", "draft")).toBe(false)
    expect(canTransition("draft", "title_approved")).toBe(false)
  })
  it("validates keywords against the rules", () => {
    const s = researchInput(DEFAULT_RULES)
    const ok = {
      title:
        "Effect of core stability exercises on chronic low back pain in nurses",
      keywords: ["low back pain", "nurses", "core stability"],
      abstract:
        "A randomised trial in three Peshawar hospitals comparing core stability with routine physiotherapy.",
    }
    expect(s.safeParse(ok).success).toBe(true)
    expect(
      s.safeParse({ ...ok, keywords: ["Nurses", "nurses", "core"] }).success
    ).toBe(false)
    expect(
      s.safeParse({ title: ok.title, keywords: [], abstract: "" }).success
    ).toBe(true)
    expect(
      researchInput({ keywordsMin: 3, keywordsMax: 6 }).safeParse({
        ...ok,
        keywords: ["one", "two"],
      }).success
    ).toBe(false)
    expect(s.safeParse({ ...ok, title: "Too short" }).success).toBe(false)
  })
})
