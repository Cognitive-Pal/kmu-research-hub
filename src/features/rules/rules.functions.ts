import { createServerFn } from "@tanstack/react-start"
import { updateRulesInput } from "@/domain/rules"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

/** The rules page: current rules and recent changes. KMU only. */
export const rulesPageFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { readRules, ruleHistory } =
      await import("@/server/services/rules.server")
    const deps = currentDeps()
    const history = await ruleHistory(deps, context.viewer)
    return { current: await readRules(deps), history }
  })

export const updateRulesFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(updateRulesInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { updateRules } = await import("@/server/services/rules.server")
    return updateRules(currentDeps(), context.viewer, data)
  })
