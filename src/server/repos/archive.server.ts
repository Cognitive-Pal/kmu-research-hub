import {
  and,
  arrayContains,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm"
import {
  archiveImports,
  files,
  institutes,
  programs,
  research,
} from "../db/schema.server"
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

/** Sets the people's CNICs and registration numbers on an archive record the institute already has. False when nothing matched. */
export async function setArchivePeople(
  ex: Executor,
  instituteId: string,
  titleNorm: string,
  numbers: Partial<
    Pick<
      typeof research.$inferInsert,
      "studentCnics" | "studentRegNos" | "supervisorCnics"
    >
  >
): Promise<boolean> {
  const rows = await ex
    .update(research)
    .set({ ...numbers, updatedAt: new Date() })
    .where(
      and(
        eq(research.instituteId, instituteId),
        eq(research.titleNorm, titleNorm),
        eq(research.source, "archive")
      )
    )
    .returning({ id: research.id })
  return rows.length > 0
}

/**
 * Archive records that name this person, newest first: a student by CNIC or by registration number
 * (within their own institute), a supervisor by CNIC. Hidden ones stay out.
 */
export function thesesOf(
  ex: Executor,
  who: {
    cnic: string | null
    regNo: { key: string; instituteId: string } | null
  }
) {
  const student = sql`(${
    or(
      who.cnic ? arrayContains(research.studentCnics, [who.cnic]) : undefined,
      who.regNo
        ? and(
            eq(research.instituteId, who.regNo.instituteId),
            arrayContains(research.studentRegNos, [who.regNo.key])
          )
        : undefined
    ) ?? sql`false`
  })`
  return ex
    .select({
      id: research.id,
      source: research.source,
      researchCode: research.researchCode,
      title: research.title,
      year: research.year,
      program: sql<
        string | null
      >`coalesce(${programs.name}, ${research.programLabel})`,
      instituteCode: institutes.code,
      students: research.studentNames,
      supervisor: research.supervisorName,
      asStudent: sql<boolean>`${student}`,
    })
    .from(research)
    .innerJoin(institutes, eq(institutes.id, research.instituteId))
    .leftJoin(programs, eq(programs.id, research.programId))
    .where(
      and(
        eq(research.source, "archive"),
        eq(research.hidden, false),
        or(
          student,
          who.cnic
            ? arrayContains(research.supervisorCnics, [who.cnic])
            : undefined
        )
      )
    )
    .orderBy(desc(research.year), research.title)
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
