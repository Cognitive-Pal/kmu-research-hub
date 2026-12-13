import { isAppError } from "@/lib/app-error"

/**
 * Splits a failed submit into field errors and a notice for the top of the form.
 * The notice is left out when it only repeats a field error, so no message shows twice.
 */
export function formError(
  err: unknown,
  fallback = "Something went wrong. Try again."
): { issues: Record<string, string>; notice: string | null } {
  if (!isAppError(err)) return { issues: {}, notice: fallback }
  const repeats = Object.values(err.issues).includes(err.message)
  return { issues: err.issues, notice: repeats ? null : err.message }
}
