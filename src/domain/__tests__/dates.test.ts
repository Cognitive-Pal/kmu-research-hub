import { describe, expect, it } from "vitest"
import {
  ageLabel,
  dayLabel,
  daysBetween,
  formatListDate,
  formatRecordDate,
  karachiYear,
} from "@/domain/dates"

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
  it("says today for a date on the same Karachi day, else day and month", () => {
    const now = new Date("2026-11-29T18:30:00Z") // 23:30 in Karachi
    expect(dayLabel(new Date("2026-11-28T19:30:00Z"), now)).toBe("today")
    expect(dayLabel(new Date("2026-11-25T05:00:00Z"), now)).toBe("25 Nov")
  })
})

describe("ageLabel", () => {
  const now = new Date("2026-12-05T10:00:00Z")
  it("says today, yesterday, or how many days", () => {
    expect(ageLabel(new Date("2026-12-05T01:00:00Z"), now)).toBe("today")
    expect(ageLabel(new Date("2026-12-04T09:00:00Z"), now)).toBe("yesterday")
    expect(ageLabel(new Date("2026-11-27T09:00:00Z"), now)).toBe("8 days ago")
    expect(daysBetween(new Date("2026-11-27T09:00:00Z"), now)).toBe(8)
  })
})
