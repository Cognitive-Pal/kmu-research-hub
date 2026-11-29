import { getDb } from "./db/client.server"
import { getPorts } from "./ports.server"
import { getMemberships, getMustChangePassword } from "./repos/people.server"
import type { Viewer } from "@/domain/authz"

export async function loadViewer(): Promise<Viewer | null> {
  const user = await getPorts().auth.currentUser()
  if (!user) return null
  const db = getDb()
  const [ms, oneTime] = await Promise.all([
    getMemberships(db, user.id),
    getMustChangePassword(db, user.id),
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
