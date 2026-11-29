import { createFileRoute, redirect } from "@tanstack/react-router"

/** The KMU admin area arrives in plan 03. */
export const Route = createFileRoute("/_app/kmu")({
  beforeLoad: () => {
    throw redirect({ to: "/home" })
  },
})
