import type { LinkOptions } from "@tanstack/react-router"

/** Approved research opens by its Research ID; archive records by their id. */
export const recordLink = (r: {
  id: string
  researchCode: string | null
}): LinkOptions =>
  r.researchCode
    ? { to: "/research/$code", params: { code: r.researchCode } }
    : { to: "/archive/$id", params: { id: r.id } }
