import type { z } from "zod"

/** Zod issues as `{ "focal.email": "message" }`, the first message per field: the shape AppError.issues uses. */
export function issuesByPath(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of error.issues) {
    out[i.path.join(".") || "_"] ??= i.message
    if (i.path.length > 1) out[String(i.path[0])] ??= i.message
  }
  return out
}
