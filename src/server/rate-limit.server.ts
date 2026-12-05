import { AppError } from "@/lib/app-error"
import { getPorts } from "./ports.server"
import { clientIp } from "./request-ip.server"

/** One Cloudflare rate limit binding per action; limits live in wrangler.jsonc. */
export type RateLimitName = "auth" | "form" | "slip" | "check"

type Binding = Pick<RateLimit, "limit">

export function cloudflareRateLimits(env: {
  RL_AUTH: Binding
  RL_FORM: Binding
  RL_SLIP: Binding
  RL_CHECK: Binding
}) {
  const bindings: Record<RateLimitName, Binding> = {
    auth: env.RL_AUTH,
    form: env.RL_FORM,
    slip: env.RL_SLIP,
    check: env.RL_CHECK,
  }
  return {
    async limit(name: RateLimitName, key: string) {
      const { success } = await bindings[name].limit({ key: `${name}:${key}` })
      return success
    },
  }
}

/** Keys signed-out actions by IP. Without a Cloudflare IP (local dev), everyone shares one key. */
export const ipKey = () => clientIp() ?? "unknown"

export async function enforceRateLimit(name: RateLimitName, key: string) {
  if (!(await getPorts().rateLimit.limit(name, key)))
    throw new AppError(
      "RATE_LIMITED",
      "Too many tries. Wait a minute and try again."
    )
}
