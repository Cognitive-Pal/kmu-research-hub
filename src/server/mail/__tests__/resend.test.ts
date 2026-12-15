import { afterEach, describe, expect, it, vi } from "vitest"
import { resendMailer } from "../resend.server"

describe("resendMailer", () => {
  afterEach(() => vi.unstubAllGlobals())

  async function sentBody(extra: { replyTo?: string }) {
    const fetch = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response("{}"))
    )
    vi.stubGlobal("fetch", fetch)
    await resendMailer({ apiKey: "k", from: "hub@example.org" }).send({
      to: "amna@example.com",
      subject: "Hello",
      text: "Hi",
      ...extra,
    })
    return JSON.parse(String(fetch.mock.calls[0]![1].body)) as object
  }

  it("sets Reply-To when the mail has one", async () => {
    expect(await sentBody({ replyTo: "bilal@example.org" })).toMatchObject({
      to: ["amna@example.com"],
      reply_to: ["bilal@example.org"],
    })
  })
  it("leaves Reply-To out otherwise", async () => {
    expect(await sentBody({})).not.toHaveProperty("reply_to")
  })
})
