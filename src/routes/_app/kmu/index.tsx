import { createFileRoute, redirect } from "@tanstack/react-router"

/** The KMU admin starts on the institutes list, which carries the overview numbers. */
export const Route = createFileRoute("/_app/kmu/")({
  beforeLoad: () => {
    throw redirect({ to: "/kmu/institutes" })
  },
})
