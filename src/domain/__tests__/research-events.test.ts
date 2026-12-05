import { describe, expect, it } from "vitest"
import { eventLine } from "@/domain/research-events"

describe("eventLine", () => {
  it("names the actor and the Research ID", () => {
    expect(
      eventLine({ kind: "accepted", data: null, actorName: "Dr. Farah Naz" })
    ).toBe("Dr. Farah Naz accepted the request")
    expect(
      eventLine({
        kind: "approved",
        data: { researchCode: "IPMR-DPT-2026-001" },
        actorName: "Dr. Farah Naz",
      })
    ).toBe("Research ID IPMR-DPT-2026-001 issued")
    expect(
      eventLine({
        kind: "sent",
        data: { afterRevision: true },
        actorName: null,
      })
    ).toBe("Revised title sent back to the supervisor")
  })

  it("names the confirmed student, when the event recorded them", () => {
    const confirmed = (data: { name: string } | null) =>
      eventLine({ kind: "student_confirmed", data, actorName: "Dr. Saima Gul" })
    expect(confirmed({ name: "Zara Malik" })).toBe(
      "Dr. Saima Gul confirmed Zara Malik"
    )
    expect(confirmed(null)).toBe("Dr. Saima Gul confirmed the student")
  })

  it("tells the team's story", () => {
    expect(
      eventLine({
        kind: "co_author_invited",
        data: { name: "Zara Khan", crossInstitute: true },
        actorName: "Ayesha Khan",
      })
    ).toBe("Ayesha Khan invited Zara Khan, waiting for both institute admins")
    expect(
      eventLine({
        kind: "invitation_expired",
        data: { name: "Usman Ali" },
        actorName: null,
      })
    ).toBe("Usman Ali's invitation expired")
  })
})
