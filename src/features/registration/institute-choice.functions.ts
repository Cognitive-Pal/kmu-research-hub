import { createServerFn } from "@tanstack/react-start"
import {
  instituteChoiceInput,
  instituteSearchInput,
} from "@/domain/institute-choice"
import { errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

/** Public: open institutes matching what was typed, a page at a time. */
export const findInstitutesFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(instituteSearchInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { findInstitutes } =
      await import("@/server/services/institute-choice.server")
    return findInstitutes(currentDeps(), data)
  })

/** Public: the chosen institute and its programs, or null when it is not open. */
export const instituteChoiceFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(instituteChoiceInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { instituteChoice } =
      await import("@/server/services/institute-choice.server")
    return instituteChoice(currentDeps(), data)
  })
