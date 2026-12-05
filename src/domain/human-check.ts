import { z } from "zod"

/** The Cloudflare Turnstile token a public form sends with its data. */
export const turnstileToken = z
  .string()
  .min(1, "Please complete the check.")
  .max(4096)
