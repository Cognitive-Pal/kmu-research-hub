import { Outlet, createFileRoute } from "@tanstack/react-router"
import { AppFrame } from "@/components/app/route-states"
import { requireSignedIn } from "@/lib/guards"

/** Pathless layout for every signed-in page. */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => ({
    session: await requireSignedIn(context, location),
  }),
  // While it checks who is signed in, the page before stays on screen with the progress bar. The
  // empty frame only covers the moment the menu and the page's own skeleton still download, so it
  // is part of the main bundle.
  pendingMs: Infinity,
  pendingComponent: AppFrame,
  codeSplitGroupings: [],
  component: Outlet,
})
