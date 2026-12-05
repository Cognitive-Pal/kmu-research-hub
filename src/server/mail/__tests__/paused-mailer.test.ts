import { afterEach, describe, expect, it, vi } from "vitest"
import { pausedMailer } from "../paused-mailer.server"

describe("pausedMailer", () => {
  afterEach(() => vi.restoreAllMocks())

  it("logs the recipient and subject but never the body, which can hold tokens", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {})
    await pausedMailer().send({
      to: "student@example.com",
      subject: "Your invitation",
      text: "Open https://hub/invite?token=secret-token",
      html: "<a href='https://hub/invite?token=secret-token'>Join</a>",
    })
    const logged = log.mock.calls.flat().join(" ")
    expect(logged).toContain("student@example.com")
    expect(logged).toContain("Your invitation")
    expect(logged).not.toContain("secret-token")
  })
})
