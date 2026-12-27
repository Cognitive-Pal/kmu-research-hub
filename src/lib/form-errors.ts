import { useEffect, useState } from "react"

type Errors = Record<string, string>

/** Brings the first field with a problem into view and focuses it; without one, the form's notice. */
function showFirstError() {
  const root =
    [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document
  const mark = root.querySelector('.rh-field__error, [aria-invalid="true"]')
  // The last notice: a form's own problem comes after any advice above it.
  const target = mark
    ? (mark.closest(".rh-field") ?? mark)
    : [...root.querySelectorAll(".rh-notice--blocked")].at(-1)
  if (!target) return
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches
  target.scrollIntoView({
    behavior: still ? "auto" : "smooth",
    block: "center",
  })
  if (mark)
    target
      .querySelector<HTMLElement>(
        ":is(input, textarea, select, button):not(:disabled, [type=hidden], [aria-hidden=true], .rh-tag button)"
      )
      ?.focus({ preventScroll: true })
}

/** Returns a function to call when a submit fails: once the errors are drawn, it shows the first. */
export function useShowFirstError() {
  const [failures, setFailures] = useState(0)
  useEffect(() => {
    if (failures) showFirstError()
  }, [failures])
  return () => setFailures((n) => n + 1)
}

/**
 * A form's field errors. `setErrors` changes them quietly, as when a field is corrected;
 * `failWith` is for a failed submit and also takes the person to the first error.
 */
export function useFormErrors() {
  const [errors, setErrors] = useState<Errors>({})
  const show = useShowFirstError()
  const failWith = (issues: Errors) => {
    setErrors(issues)
    show()
  }
  return [errors, setErrors, failWith] as const
}
