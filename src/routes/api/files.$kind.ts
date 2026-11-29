import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/files/$kind")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { handleFileUpload } =
          await import("@/server/services/upload-route.server")
        return handleFileUpload(request, params.kind)
      },
    },
  },
})
