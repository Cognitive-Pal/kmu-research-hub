import { createFileRoute, redirect } from "@tanstack/react-router"

/** The supervisor's requests page arrives in plan 04. */
export const Route = createFileRoute("/_app/supervisor")({
  beforeLoad: () => {
    throw redirect({ to: "/home" })
  },
})
