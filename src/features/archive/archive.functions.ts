import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  ARCHIVE_BATCH_SIZE,
  MAX_ARCHIVE_ROWS,
  numberedArchiveRow,
} from "@/domain/archive"
import { authedMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

const id = z.string().min(1).max(64)
const byImport = z.object({ importId: id })

export const archiveImportsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(z.object({ instituteId: id })))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { archiveImportsOf } =
      await import("@/server/services/archive.server")
    return archiveImportsOf(currentDeps(), context.viewer, data.instituteId)
  })

export const archiveImportFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(byImport))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { archiveImport } = await import("@/server/services/archive.server")
    return archiveImport(currentDeps(), context.viewer, data.importId)
  })

export const startArchiveImportFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      z.object({
        instituteId: id,
        fileName: z.string().trim().min(1).max(255),
        rowCount: z.number().int().min(1).max(MAX_ARCHIVE_ROWS),
      })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { startArchiveImport } =
      await import("@/server/services/archive.server")
    return startArchiveImport(currentDeps(), context.viewer, data)
  })

export const addArchiveBatchFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(
    validate(
      z.object({
        importId: id,
        offset: z.number().int().min(0),
        rows: z.array(numberedArchiveRow).min(1).max(ARCHIVE_BATCH_SIZE),
      })
    )
  )
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { addArchiveBatch } = await import("@/server/services/archive.server")
    return addArchiveBatch(currentDeps(), context.viewer, data)
  })

export const finishArchiveImportFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(byImport))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { finishArchiveImport } =
      await import("@/server/services/archive.server")
    return finishArchiveImport(currentDeps(), context.viewer, data.importId)
  })

export const undoArchiveImportFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(byImport))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { undoArchiveImport } =
      await import("@/server/services/archive.server")
    return undoArchiveImport(currentDeps(), context.viewer, data.importId)
  })

export const archivePdfsFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .validator(validate(byImport))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { attachArchivePdfs } =
      await import("@/server/services/archive.server")
    return attachArchivePdfs(currentDeps(), context.viewer, data)
  })
