import { homePathFor } from "@/domain/home"
import { AppError } from "@/lib/app-error"
import { touchLastSignIn } from "../repos/people.server"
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
