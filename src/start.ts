import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start"
import { appErrorAdapter } from "@/lib/app-error"

/**
 * `'unsafe-inline'` scripts: TanStack Start inlines its SSR hydration data; revisit when Start
 * supports CSP nonces. Images may come from object storage (presigned student card photos).
 * PDF downloads are top-level navigations, so `connect-src 'self'` does not block them.
 */
function contentSecurityPolicy(storageOrigin: string | null) {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data:${storageOrigin ? ` ${storageOrigin}` : ""}`,
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src https://challenges.cloudflare.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ")
}

const originOf = (url: string | undefined) => (url ? new URL(url).origin : null)

const securityHeaders = createMiddleware({ type: "request" }).server(
  async ({ next }) => {
    const result = await next()
    const h = result.response.headers
    h.set(
      "Content-Security-Policy",
      contentSecurityPolicy(originOf(process.env.AWS_ENDPOINT_URL_S3))
    )
    h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    h.set("X-Content-Type-Options", "nosniff")
    h.set("Referrer-Policy", "strict-origin-when-cross-origin")
    h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return result
  }
)

/** Sessions ride on cookies, so server functions must reject cross-site calls. */
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
})

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeaders, csrfMiddleware],
  serializationAdapters: [appErrorAdapter],
}))
