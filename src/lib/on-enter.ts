import type { KeyboardEvent } from "react"

/**
 * Keydown handler for a one-line text box drawn as a textarea (a title): Enter runs
 * `action` instead of adding a new line. Shift+Enter and IME composition are left alone.
 */
export const onEnter =
  (action: () => void) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    action()
  }

/** Keydown handler for a multi-line text box: Ctrl+Enter (Cmd+Enter on a Mac) submits its form. */
export const submitOnCtrlEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => {
  if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return
  e.preventDefault()
  e.currentTarget.form?.requestSubmit()
}
