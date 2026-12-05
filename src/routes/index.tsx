import { createFileRoute, redirect } from "@tanstack/react-router"
import { homePathFor } from "@/domain/home"
import { sessionQuery } from "@/features/auth/auth.queries"

/** The front door: signed-in people go to their own home, everyone else to the library. */
export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery)
    throw redirect({ href: session ? homePathFor(session) : "/library" })
  },
})
