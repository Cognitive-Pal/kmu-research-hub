import { Outlet, createFileRoute } from "@tanstack/react-router"
import { requireSignedIn } from "@/lib/guards"

/** Pathless layout for every signed-in page. */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => ({
    session: await requireSignedIn(context, location),
  }),
  component: Outlet,
})
