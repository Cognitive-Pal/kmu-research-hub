import { describe, expect, it } from "vitest"
import { formatListDate, formatRecordDate, karachiYear } from "@/domain/dates"

describe("dates", () => {
  it("uses Karachi time for the year (UTC+5)", () => {
    expect(karachiYear(new Date("2026-12-31T19:30:00Z"))).toBe(2027)
    expect(karachiYear(new Date("2026-12-31T18:59:00Z"))).toBe(2026)
  })
  it("formats list and record dates", () => {
    const d = new Date("2026-11-26T05:00:00Z")
    expect(formatListDate(d)).toBe("26 Nov 2026")
    expect(formatRecordDate(d)).toBe("26 November 2026")
  })
})
