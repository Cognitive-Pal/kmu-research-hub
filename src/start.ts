import { createCsrfMiddleware, createStart } from "@tanstack/react-start"
import { appErrorAdapter } from "@/lib/app-error"

/** Sessions ride on cookies, so server functions must reject cross-site calls. */
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
})

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware],
  serializationAdapters: [appErrorAdapter],
}))
