import { z } from "zod"

/** Students and faculty may join an institute while it sets up Research Hub, or once it is live. */
export const OPEN_STAGES = ["setting_up", "live"] as const

export const isOpen = (stage: string) =>
  (OPEN_STAGES as ReadonlyArray<string>).includes(stage)

export const instituteSearchInput = z.object({
  q: z.string().trim().max(100).catch(""),
  limit: z.number().int().min(1).max(50).optional(),
})
export const instituteChoiceInput = z.object({ id: z.string().min(1).max(64) })

/** How an institute's state reads to a student, in plain words. */
export const STANDING = {
  live: {
    label: "Open",
    title: "Your institute is open on Research Hub",
    detail: "You can send your research title to a supervisor.",
  },
  gettingReady: {
    label: "Getting ready",
    title: "Your institute is getting ready",
    detail:
      "Your institute is still setting up Research Hub. You can register, search the library and test title similarity now. Sending a title to a supervisor opens when it goes live.",
  },
} as const

export const standingOf = (live: boolean) =>
  live ? STANDING.live : STANDING.gettingReady
