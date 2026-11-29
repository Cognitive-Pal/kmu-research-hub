import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/")({
  component: () => (
    <main style={{ padding: 40 }}>
      <h1 className="rh-page-title">Research Hub</h1>
    </main>
  ),
})
