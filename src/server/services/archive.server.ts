import { requireRole } from "@/domain/authz"
import {
  MAX_ARCHIVE_ROWS,
  UNDO_HOURS,
  matchProgram,
  namesOtherInstitute,
} from "@/domain/archive"
import { newId } from "@/domain/ids"
import { normaliseTitle } from "@/domain/text"
import { AppError } from "@/lib/app-error"
import { enqueueJob } from "../jobs/jobs.server"
import {
  deleteImportRows,
  existingTitleNorms,
  getImport,
  importsOf,
  insertArchiveRows,
  insertImport,
  lockImport,
  missingPdfs,
  updateImport,
} from "../repos/archive.server"
import { writeAudit } from "../repos/audit.server"
import { getInstitute, institutePrograms } from "../repos/institutes.server"
import type { NumberedArchiveRow } from "@/domain/archive"
import type { Viewer } from "@/domain/authz"
import type { Executor } from "../db/client.server"
import type { SkippedRow } from "../db/schema.server"
import type { Deps } from "../deps.server"

const ALREADY_THERE = "Already in Research Hub"
const EARLIER_ROW = "Same title as an earlier row in this file"
const HOUR_MS = 3_600_000

/** The import, after checking the viewer is an admin of its institute. */
async function ownImport(
  ex: Executor,
  viewer: Viewer,
  importId: string,
  load = getImport
) {
  const imp = await load(ex, importId)
  if (!imp) throw new AppError("NOT_FOUND", "We could not find this import.")
  requireRole(viewer, "institute_admin", imp.instituteId)
  return imp
}

const processed = (imp: { importedCount: number; skipped: Array<unknown> }) =>
  imp.importedCount + imp.skipped.length

export async function startArchiveImport(
  deps: Deps,
  viewer: Viewer,
  input: { instituteId: string; fileName: string; rowCount: number }
): Promise<{ importId: string }> {
  requireRole(viewer, "institute_admin", input.instituteId)
  if (input.rowCount < 1 || input.rowCount > MAX_ARCHIVE_ROWS)
    throw new AppError(
      "VALIDATION",
      `Import from 1 to ${MAX_ARCHIVE_ROWS} rows at a time.`
    )
  const importId = newId("imp")
  await deps.db.transaction(async (tx) => {
    await insertImport(tx, {
      id: importId,
      instituteId: input.instituteId,
      fileName: input.fileName,
      status: "importing",
      rowCount: input.rowCount,
      importedCount: 0,
      skipped: [],
      createdBy: viewer.userId,
      createdAt: deps.ports.now(),
    })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "archive.import_started",
      subjectType: "archive_import",
      subjectId: importId,
      instituteId: input.instituteId,
      data: { fileName: input.fileName, rowCount: input.rowCount },
    })
  })
  return { importId }
}

/**
 * Adds one batch of rows. Batches must arrive in order (`offset` is the number of rows already
 * sent), so a batch resent after a lost reply is refused instead of counted twice.
 */
export async function addArchiveBatch(
  deps: Deps,
  viewer: Viewer,
  input: { importId: string; offset: number; rows: Array<NumberedArchiveRow> }
): Promise<{ imported: number; skipped: Array<SkippedRow> }> {
  return deps.db.transaction(async (tx) => {
    const imp = await ownImport(tx, viewer, input.importId, lockImport)
    if (imp.status !== "importing")
      throw new AppError("CONFLICT", "This import is already finished.")
    if (input.offset !== processed(imp))
      throw new AppError(
        "CONFLICT",
        "This part of the file was already sent. Reload the page to carry on."
      )
    if (processed(imp) + input.rows.length > imp.rowCount)
      throw new AppError(
        "VALIDATION",
        "This batch goes past the end of the file."
      )

    const [programs, institute] = await Promise.all([
      institutePrograms(tx, imp.instituteId),
      getInstitute(tx, imp.instituteId),
    ])
    const norms = input.rows.map((r) => normaliseTitle(r.title))
    const taken = await existingTitleNorms(tx, imp.instituteId, norms)
    const skipped: Array<SkippedRow> = []
    const at = deps.ports.now()
    const rows = input.rows.flatMap((r, i) => {
      const titleNorm = norms[i]!
      if (institute && namesOtherInstitute(r.institute, institute)) {
        skipped.push({
          row: r.row,
          reason: `Names another institute: ${r.institute}`,
        })
        return []
      }
      if (taken.has(titleNorm)) {
        const reason =
          taken.get(titleNorm) === imp.id ? EARLIER_ROW : ALREADY_THERE
        skipped.push({ row: r.row, reason })
        return []
      }
      taken.set(titleNorm, imp.id)
      const programId = r.program ? matchProgram(r.program, programs) : null
      return [
        {
          id: newId("res"),
          source: "archive" as const,
          stage: "completed" as const,
          instituteId: imp.instituteId,
          importId: imp.id,
          title: r.title,
          titleNorm,
          year: r.year,
          keywords: r.keywords,
          abstract: r.abstract ?? null,
          programId,
          programLabel: programId ? null : (r.program ?? null),
          supervisorName: r.supervisorName ?? null,
          studentNames: r.studentNames ?? null,
          archivePdfName: r.pdfFileName ?? null,
          version: 1,
          createdAt: at,
          updatedAt: at,
        },
      ]
    })

    await insertArchiveRows(tx, rows)
    if (rows.length)
      await enqueueJob(tx, "archive_embed_batch", {
        ids: rows.map((r) => r.id),
      })
    await updateImport(tx, imp.id, {
      importedCount: imp.importedCount + rows.length,
      skipped: [...imp.skipped, ...skipped],
    })
    return { imported: rows.length, skipped }
  })
}

export async function finishArchiveImport(
  deps: Deps,
  viewer: Viewer,
  importId: string
): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const imp = await ownImport(tx, viewer, importId, lockImport)
    if (imp.status !== "importing") return
    const at = deps.ports.now()
    await updateImport(tx, importId, {
      status: "done",
      finishedAt: at,
      undoUntil: new Date(at.getTime() + UNDO_HOURS * HOUR_MS),
    })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "archive.import_finished",
      subjectType: "archive_import",
      subjectId: importId,
      instituteId: imp.instituteId,
      data: { importedCount: imp.importedCount, skipped: imp.skipped.length },
    })
  })
}

/** Deletes everything the import added. An unfinished import can always be undone. */
export async function undoArchiveImport(
  deps: Deps,
  viewer: Viewer,
  importId: string
): Promise<void> {
  const keys = await deps.db.transaction(async (tx) => {
    const imp = await ownImport(tx, viewer, importId, lockImport)
    const at = deps.ports.now()
    if (imp.status === "undone")
      throw new AppError("CONFLICT", "This import is already undone.")
    if (imp.undoUntil && at > imp.undoUntil)
      throw new AppError(
        "VALIDATION",
        "This import can no longer be undone. Hide single records instead."
      )
    const objectKeys = await deleteImportRows(tx, importId)
    await updateImport(tx, importId, {
      status: "undone",
      undoneAt: at,
      undoneBy: viewer.userId,
    })
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "archive.import_undone",
      subjectType: "archive_import",
      subjectId: importId,
      instituteId: imp.instituteId,
    })
    return objectKeys
  })
  await Promise.all(keys.map((k) => deps.ports.storage.delete(k)))
}

/** The import's rows still waiting for their PDF, so the browser can match files by name. */
export async function attachArchivePdfs(
  deps: Deps,
  viewer: Viewer,
  input: { importId: string }
): Promise<Array<{ researchId: string; pdfFileName: string }>> {
  await ownImport(deps.db, viewer, input.importId)
  const rows = await missingPdfs(deps.db, input.importId)
  return rows.map((r) => ({
    researchId: r.researchId,
    pdfFileName: r.pdfFileName!,
  }))
}

export async function archiveImport(
  deps: Deps,
  viewer: Viewer,
  importId: string
) {
  const imp = await ownImport(deps.db, viewer, importId)
  return { ...imp, processed: processed(imp) }
}

export async function archiveImportsOf(
  deps: Deps,
  viewer: Viewer,
  instituteId: string
) {
  requireRole(viewer, "institute_admin", instituteId)
  return importsOf(deps.db, instituteId)
}
