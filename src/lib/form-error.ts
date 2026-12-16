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
  // `_` marks a problem with the whole form, such as a failed bot check: no field shows it.
  const { _: formIssue, ...issues } = err.issues
  const repeats = !formIssue && Object.values(issues).includes(err.message)
  return { issues, notice: repeats ? null : err.message }
}
