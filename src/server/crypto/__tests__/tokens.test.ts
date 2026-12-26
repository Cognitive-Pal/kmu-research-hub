import { describe, expect, it } from "vitest"
import { hashToken, randomToken } from "@/server/crypto/tokens.server"

const pepper = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))

describe("tokens", () => {
  it("makes url-safe tokens and stable hashes", async () => {
    const t = randomToken()
    expect(t).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(randomToken()).not.toBe(t)
    expect(await hashToken(t, pepper)).toMatch(/^[0-9a-f]{64}$/)
    expect(await hashToken(t, pepper)).toBe(await hashToken(t, pepper))
    expect(await hashToken(t, btoa("another pepper value"))).not.toBe(
      await hashToken(t, pepper)
    )
  })
})
