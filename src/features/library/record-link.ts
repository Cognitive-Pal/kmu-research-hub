import type { LinkOptions } from "@tanstack/react-router"

/** Archive records open by their id; submitted research by its Research ID, or its id until approved. */
export const recordLink = (r: {
  id: string
  researchCode: string | null
  source: "submitted" | "archive"
}): LinkOptions =>
  r.source === "archive"
    ? { to: "/archive/$id", params: { id: r.id } }
    : { to: "/research/$code", params: { code: r.researchCode ?? r.id } }
