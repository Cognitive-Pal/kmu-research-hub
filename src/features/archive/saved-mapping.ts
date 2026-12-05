import type { ArchiveField } from "@/domain/archive"

type SavedMapping = {
  fileName: string
  mapping: Array<ArchiveField | null>
  /** Duplicate copies the admin chose to leave out. */
  dropped: Array<number>
}
const key = (importId: string) => `archive-mapping:${importId}`

/** Keeps the column matching for this tab, so an interrupted import can carry on with the same file. */
export function rememberMapping(importId: string, saved: SavedMapping) {
  sessionStorage.setItem(key(importId), JSON.stringify(saved))
}

export function savedMapping(importId: string): SavedMapping | null {
  try {
    const raw = sessionStorage.getItem(key(importId))
    return raw ? (JSON.parse(raw) as SavedMapping) : null
  } catch {
    return null
  }
}
