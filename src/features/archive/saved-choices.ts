import type { RowEdits } from "./archive-rows"

type SavedChoices = {
  fileName: string
  /** Duplicate copies the admin chose to leave out. */
  dropped: Array<number>
  /** Corrections the admin typed on the check step. */
  edits?: RowEdits
}
const key = (importId: string) => `archive-choices:${importId}`

/** Keeps the chosen copies and corrections for this tab, so an interrupted import can carry on with the same file. */
export function rememberChoices(importId: string, saved: SavedChoices) {
  sessionStorage.setItem(key(importId), JSON.stringify(saved))
}

export function savedChoices(importId: string): SavedChoices | null {
  try {
    const raw = sessionStorage.getItem(key(importId))
    return raw ? (JSON.parse(raw) as SavedChoices) : null
  } catch {
    return null
  }
}
