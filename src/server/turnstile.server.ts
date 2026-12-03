import type { TurnstilePort } from "./ports.server"

/** Cloudflare Turnstile siteverify. Any failure, including Cloudflare being down, counts as not passed. */
export function cloudflareTurnstile(secret: string): TurnstilePort {
  return {
    async verify(token, ip) {
      const body = new FormData()
      body.set("secret", secret)
      body.set("response", token)
      if (ip) body.set("remoteip", ip)
      const res = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        { method: "POST", body }
      )
      if (!res.ok) return false
      const data: { success: boolean } = await res.json()
      return data.success
    },
  }
}
