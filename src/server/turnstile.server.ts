import { AppError } from "@/lib/app-error"
import type { Deps } from "./deps.server"
import type { TurnstilePort } from "./ports.server"

export const CHECK_FAILED = "Please complete the check and try again."

/** Throws the form-level error public forms show when the bot check fails. */
export async function verifyHuman(
  deps: Deps,
  token: string,
  ip: string | null
) {
  if (!(await deps.ports.turnstile.verify(token, ip)))
    throw new AppError("VALIDATION", CHECK_FAILED, { _: CHECK_FAILED })
}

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
