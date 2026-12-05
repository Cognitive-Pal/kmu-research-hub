import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import { archiveImports, files, research } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type ArchiveImportRow = typeof archiveImports.$inferSelect

export async function insertImport(
  ex: Executor,
  row: typeof archiveImports.$inferInsert
): Promise<void> {
  await ex.insert(archiveImports).values(row)
}

export async function getImport(ex: Executor, id: string) {
  const [i] = await ex
    .select()
    .from(archiveImports)
    .where(eq(archiveImports.id, id))
  return i
}

/** Locks the import row, so two batches of one import never run at the same time. */
export async function lockImport(ex: Executor, id: string) {
  const [i] = await ex
    .select()
    .from(archiveImports)
    .where(eq(archiveImports.id, id))
    .for("update")
  return i
}

export async function updateImport(
  ex: Executor,
  id: string,
  patch: Partial<typeof archiveImports.$inferInsert>
): Promise<void> {
  await ex.update(archiveImports).set(patch).where(eq(archiveImports.id, id))
}

export function importsOf(ex: Executor, instituteId: string) {
  return ex
    .select()
    .from(archiveImports)
    .where(eq(archiveImports.instituteId, instituteId))
    .orderBy(desc(archiveImports.createdAt))
}

/** The institute's records with these normalised titles: title to the import that added it, if any. */
export async function existingTitleNorms(
  ex: Executor,
  instituteId: string,
  norms: Array<string>
): Promise<Map<string, string | null>> {
  if (!norms.length) return new Map()
  const rows = await ex
    .select({ titleNorm: research.titleNorm, importId: research.importId })
    .from(research)
    .where(
      and(
        eq(research.instituteId, instituteId),
        inArray(research.titleNorm, norms)
      )
    )
  return new Map(rows.map((r) => [r.titleNorm, r.importId]))
}

export async function insertArchiveRows(
  ex: Executor,
  rows: Array<typeof research.$inferInsert>
): Promise<void> {
  if (rows.length) await ex.insert(research).values(rows)
}

/** Deletes the import's archive rows and their PDF file rows; returns the object keys to remove. */
export async function deleteImportRows(
  ex: Executor,
  importId: string
): Promise<Array<string>> {
  const deleted = await ex
    .delete(research)
    .where(and(eq(research.importId, importId), eq(research.source, "archive")))
    .returning({ pdfFileId: research.pdfFileId })
  const fileIds = deleted.flatMap((r) => (r.pdfFileId ? [r.pdfFileId] : []))
  if (!fileIds.length) return []
  const gone = await ex
    .delete(files)
    .where(inArray(files.id, fileIds))
    .returning({ objectKey: files.objectKey })
  return gone.map((f) => f.objectKey)
}

/** Rows of the import that named a PDF file that has not been uploaded yet. */
export function missingPdfs(ex: Executor, importId: string) {
  return ex
    .select({ researchId: research.id, pdfFileName: research.archivePdfName })
    .from(research)
    .where(
      and(
        eq(research.importId, importId),
        isNotNull(research.archivePdfName),
        isNull(research.pdfFileId)
      )
    )
    .orderBy(research.archivePdfName)
}

/** Rows still waiting for an embedding, so a retried job does no work twice. */
export function unembedded(ex: Executor, ids: Array<string>) {
  return ex
    .select({
      id: research.id,
      title: research.title,
      keywords: research.keywords,
    })
    .from(research)
    .where(and(inArray(research.id, ids), isNull(research.embedding)))
}
