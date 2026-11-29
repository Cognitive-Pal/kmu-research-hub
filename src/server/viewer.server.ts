import { getDb } from "./db/client.server"
import { getPorts } from "./ports.server"
import { getMemberships, getMustChangePassword } from "./repos/people.server"
import type { Executor } from "./db/client.server"
import type { SessionUser } from "./auth/auth-port.server"
import type { Viewer } from "@/domain/authz"

/** The viewer of the current request's session, or null when signed out. */
export async function loadViewer(): Promise<Viewer | null> {
  const user = await getPorts().auth.currentUser()
  return user ? viewerFor(getDb(), user) : null
}

export async function viewerFor(
  ex: Executor,
  user: SessionUser
): Promise<Viewer> {
  const [ms, oneTime] = await Promise.all([
    getMemberships(ex, user.id),
    getMustChangePassword(ex, user.id),
  ])
  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    memberships: ms
      .filter((m) => m.status === "active")
      .map(({ role, instituteId }) => ({ role, instituteId })),
    mustChangePassword: oneTime.mustChange,
    slipExpired: oneTime.expired,
  }
}
