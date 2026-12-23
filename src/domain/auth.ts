import { z } from "zod"
import { SIGN_IN_ROLES } from "./home"

export const emailField = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .pipe(z.email("Enter a valid email address, like name@kmu.edu.pk.").max(254))

/** The sign-in form's fields; the browser checks them before sending, the server again. */
export const signInFields = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(128, "Use at most 128 characters."),
  /** The sign-in tab: the account must hold one of its roles. */
  as: z.enum(SIGN_IN_ROLES),
})
export type SignInFields = z.infer<typeof signInFields>

export const emailFields = z.object({ email: emailField })
