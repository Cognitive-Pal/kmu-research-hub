import { homePathFor } from "@/domain/home"
import { AppError } from "@/lib/app-error"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import { passwordReset } from "../mail/templates.server"
import { touchLastSignIn } from "../repos/people.server"
import { verifyHuman } from "../turnstile.server"
import { viewerFor } from "../viewer.server"
import type { Deps } from "../deps.server"

/** Signs in and says where to go next. An expired sign-in slip is refused after the password check. */
export async function signIn(
  deps: Deps,
  email: string,
  password: string
): Promise<{ to: string }> {
  const user = await deps.ports.auth.signIn(email, password)
  const viewer = await viewerFor(deps.db, user)
  if (viewer.slipExpired) {
    // signOut clears the cookies just set; revoking also ends the session on the auth server.
    await deps.ports.auth.signOut()
    await deps.ports.auth.admin.revokeSessions(user.id)
    throw new AppError(
      "VALIDATION",
      "This sign-in slip has expired. Ask your institute admin for a new one."
    )
  }
  await touchLastSignIn(deps.db, user.id)
  return { to: homePathFor(viewer) }
}

/** Queues our own reset email after the bot check. Says nothing about whether the email has an account. */
export async function requestPasswordReset(
  deps: Deps,
  email: string,
  turnstileToken: string,
  ip: string | null
): Promise<void> {
  await verifyHuman(deps, turnstileToken, ip)
  const token = await deps.ports.auth.passwordResetToken(email)
  if (!token) return
  const link = `${appEnv().APP_ORIGIN}/reset-password?token=${encodeURIComponent(token)}`
  await enqueueJob(deps.db, "email", { to: email, ...passwordReset({ link }) })
}
