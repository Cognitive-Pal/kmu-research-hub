import { redirect } from "@tanstack/react-router"
import { sessionQuery } from "@/features/auth/auth.queries"
import type { QueryClient } from "@tanstack/react-query"
import type { Role } from "@/domain/authz"

type Ctx = { queryClient: QueryClient }
type Loc = { href: string; pathname: string }

/** beforeLoad guard: signed in, and sent to choose a password while a slip password is in use. */
export async function requireSignedIn(ctx: Ctx, location: Loc) {
  const s = await ctx.queryClient.ensureQueryData(sessionQuery)
  if (!s) throw redirect({ to: "/sign-in", search: { next: location.href } })
  if (s.mustChangePassword && location.pathname !== "/first-sign-in")
    throw redirect({ href: "/first-sign-in" })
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
