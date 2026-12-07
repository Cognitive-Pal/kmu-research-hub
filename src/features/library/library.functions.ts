import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { libraryQuery, librarySuggestQuery } from "@/domain/library"
import { publicMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const searchLibraryFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .validator(validate(libraryQuery))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchLibrary } = await import("@/server/services/library.server")
    return searchLibrary(currentDeps(), data)
  })

export const suggestLibraryFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .validator(validate(librarySuggestQuery))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { suggestLibrary } = await import("@/server/services/library.server")
    return suggestLibrary(currentDeps(), data)
  })

export const researchRecordFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .validator(validate(z.object({ code: z.string().max(64) })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { researchRecord } = await import("@/server/services/library.server")
    return researchRecord(currentDeps(), context.viewer, data.code)
  })

export const archiveRecordFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .validator(validate(z.object({ id: z.string().max(64) })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { archiveRecord } = await import("@/server/services/library.server")
    return archiveRecord(currentDeps(), context.viewer, data.id)
  })

export const pdfDownloadFn = createServerFn({ method: "POST" })
  .middleware([publicMiddleware])
  .validator(validate(z.object({ researchId: z.string().max(64) })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { pdfDownloadLink } = await import("@/server/services/pdf.server")
    return pdfDownloadLink(currentDeps(), context.viewer, data.researchId)
  })
