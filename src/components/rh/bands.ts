import type { Band } from "@/domain/similarity-bands"
import type { IconName } from "./icon-paths"

export type BandRules = { warnAt: number; blockAt: number }

/** University defaults; screens pass the live rules once they have them. */
export const DEFAULT_BAND_RULES: BandRules = { warnAt: 50, blockAt: 80 }

/** The short word and icon shown next to a score. The long words live in BAND_LABEL. */
export const BAND_MARK: Record<Band, { short: string; icon: IconName }> = {
  original: { short: "Original", icon: "check-circle" },
  review: { short: "Similar", icon: "alert" },
  blocked: { short: "Blocked", icon: "block" },
}
