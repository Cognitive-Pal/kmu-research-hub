import { createFileRoute, redirect } from "@tanstack/react-router"

/** The setup checklist lands here in plan 03; until then the admin starts with supervisors. */
export const Route = createFileRoute("/_app/admin/")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/supervisors" })
  },
})
