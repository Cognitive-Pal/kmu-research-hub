import { describe, expect, it } from "vitest"
import {
  hashToken,
  oneTimePassword,
  randomToken,
} from "@/server/crypto/tokens.server"
import { WORDS } from "@/server/crypto/words.server"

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
  it("makes slip passwords from the word list", () => {
    expect(WORDS.length).toBe(1295)
    expect(new Set(WORDS).size).toBe(WORDS.length)
    expect(oneTimePassword()).toMatch(/^[A-Z]{3,5}-\d{4}-[A-Z]{3,5}$/)
  })
})
