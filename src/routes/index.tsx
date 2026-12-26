import { createFileRoute, redirect } from "@tanstack/react-router"
import { homePathFor } from "@/domain/home"
import { sessionQuery } from "@/features/auth/auth.queries"

/** No page of its own: signed-in people go to their dashboard, everyone else to the library. */
export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery)
    if (session) throw redirect({ href: homePathFor(session) })
    throw redirect({ to: "/library" })
  },
})
