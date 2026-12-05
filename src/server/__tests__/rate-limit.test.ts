import { afterEach, describe, expect, it } from "vitest"
import { setTestPorts } from "@/server/ports.server"
import {
  cloudflareRateLimits,
  enforceRateLimit,
} from "@/server/rate-limit.server"
import { fakePorts } from "./helpers"
import type { RateLimitName } from "@/server/rate-limit.server"

const LIMITS: Record<RateLimitName, number> = {
  auth: 10,
  form: 5,
  slip: 20,
  check: 20,
}

/** Allows LIMITS[name] calls per name and key, like one Cloudflare window. */
function windowLimiter() {
  const counts = new Map<string, number>()
  return {
    async limit(name: RateLimitName, key: string) {
      const k = `${name}:${key}`
      counts.set(k, (counts.get(k) ?? 0) + 1)
      return (counts.get(k) ?? 0) <= LIMITS[name]
    },
  }
}

const times = async (n: number, fn: () => Promise<void>) => {
  for (let i = 0; i < n; i++) await fn()
}

describe("enforceRateLimit", () => {
  afterEach(() => setTestPorts(undefined))

  it("refuses the 11th sign-in from one IP and leaves other IPs alone", async () => {
    setTestPorts(fakePorts({ rateLimit: windowLimiter() }))
    await times(10, () => enforceRateLimit("auth", "1.1.1.1"))
    await expect(enforceRateLimit("auth", "1.1.1.1")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      message: "Too many tries. Wait a minute and try again.",
    })
    await expect(enforceRateLimit("auth", "2.2.2.2")).resolves.toBeUndefined()
  })

  it("refuses a title check over 20 a minute for one user", async () => {
    setTestPorts(fakePorts({ rateLimit: windowLimiter() }))
    await times(20, () => enforceRateLimit("check", "usr_a"))
    await expect(enforceRateLimit("check", "usr_a")).rejects.toMatchObject({
      code: "RATE_LIMITED",
    })
    await expect(enforceRateLimit("check", "usr_b")).resolves.toBeUndefined()
  })
})

describe("cloudflareRateLimits", () => {
  it("asks the binding for that action, with the action in the key", async () => {
    const asked: Array<string> = []
    const binding = (ok: boolean, tag: string) => ({
      limit: async ({ key }: { key: string }) => {
        asked.push(`${tag} ${key}`)
        return { success: ok }
      },
    })
    const rl = cloudflareRateLimits({
      RL_AUTH: binding(true, "auth"),
      RL_FORM: binding(true, "form"),
      RL_SLIP: binding(true, "slip"),
      RL_CHECK: binding(false, "check"),
    })
    expect(await rl.limit("auth", "1.1.1.1")).toBe(true)
    expect(await rl.limit("check", "usr_a")).toBe(false)
    expect(asked).toEqual(["auth auth:1.1.1.1", "check check:usr_a"])
  })
})
