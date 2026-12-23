import { homePathFor, signInRole } from "@/domain/home"
import { AppError } from "@/lib/app-error"
import { appEnv } from "../env.server"
import { enqueueJob } from "../jobs/jobs.server"
import { passwordReset } from "../mail/templates.server"
import { touchLastSignIn } from "../repos/people.server"
import { verifyHuman } from "../turnstile.server"
import { viewerFor } from "../viewer.server"
import type { Deps } from "../deps.server"
import type { SignInFields } from "@/domain/auth"
import type { SignInRole } from "@/domain/home"

const AS: Record<SignInRole, string> = {
  student: "a student",
  supervisor: "a supervisor",
  institute_admin: "an institute admin",
  kmu_admin: "a KMU admin",
}

/**
 * Signs in as the role of the chosen tab and says where to go next. Only after the password
 * check, so a stranger learns nothing about the account: one without that role (or with it
 * deactivated) is signed out again and refused, as is an expired sign-in slip. The tab only
 * picks the way in; every page still checks the role itself.
 */
export async function signIn(
  deps: Deps,
  { email, password, as }: SignInFields
): Promise<{ to: string }> {
  const user = await deps.ports.auth.signIn(email, password)
  const viewer = await viewerFor(deps.db, user)
  const role = signInRole(viewer, as)
  if (!role) {
    await deps.ports.auth.signOut()
    throw new AppError(
      "FORBIDDEN",
      `This account cannot sign in as ${AS[as]}. Choose the tab that matches your account.`
    )
  }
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
  return { to: homePathFor(viewer, role) }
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
