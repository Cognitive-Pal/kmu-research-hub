import { redirect } from "@tanstack/react-router"
import { sessionQuery } from "@/features/auth/auth.queries"
import type { QueryClient } from "@tanstack/react-query"
import type { Role } from "@/domain/authz"

type Ctx = { queryClient: QueryClient }
type Loc = { href: string; pathname: string }

/** Pages open to a person who still has to pick interests and skills. */
const TAG_GATE_FREE = [
  "/first-sign-in",
  "/onboarding/interests",
  "/onboarding/profile",
]

/**
 * beforeLoad guard: signed in, sent to choose a password while a slip password is in use,
 * and sent to pick interests and skills while either is missing.
 */
export async function requireSignedIn(ctx: Ctx, location: Loc) {
  const s = await ctx.queryClient.ensureQueryData(sessionQuery)
  if (!s) throw redirect({ to: "/sign-in", search: { next: location.href } })
  if (s.mustChangePassword && location.pathname !== "/first-sign-in")
    throw redirect({ href: "/first-sign-in" })
  if (s.needsTags && !TAG_GATE_FREE.includes(location.pathname))
    throw redirect({ href: "/onboarding/interests" })
  return s
}

export async function requireRoleRoute(
  ctx: Ctx,
  location: Loc,
  roles: Array<Role>
) {
  const s = await requireSignedIn(ctx, location)
  if (!s.memberships.some((m) => roles.includes(m.role)))
    throw redirect({ to: "/" })
  return s
}
