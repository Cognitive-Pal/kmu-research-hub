import { and, eq, gt, isNull } from "drizzle-orm"
import { files } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type FileRow = typeof files.$inferSelect

export async function insertFile(ex: Executor, f: typeof files.$inferInsert) {
  await ex.insert(files).values(f)
}

/** A file of this kind that this person uploaded, or undefined. */
export async function getOwnFile(
  ex: Executor,
  id: string,
  kind: FileRow["kind"],
  uploadedBy: string
) {
  const [f] = await ex
    .select({ id: files.id })
    .from(files)
    .where(
      and(
        eq(files.id, id),
        eq(files.kind, kind),
        eq(files.uploadedBy, uploadedBy)
      )
    )
  return f
}

/**
 * Attaches an unused authorisation letter, uploaded within the last hour, to an institute.
 * Returns false when there is no such letter (missing, too old, or already used).
 */
export async function claimLetter(
  ex: Executor,
  fileId: string,
  instituteId: string
): Promise<boolean> {
  const since = new Date(Date.now() - 60 * 60_000)
  const r = await ex
    .update(files)
    .set({ usedBy: instituteId })
    .where(
      and(
        eq(files.id, fileId),
        eq(files.kind, "authorisation_letter"),
        isNull(files.usedBy),
        gt(files.createdAt, since)
      )
    )
    .returning({ id: files.id })
  return r.length > 0
}

export async function getFile(ex: Executor, id: string) {
  const [f] = await ex.select().from(files).where(eq(files.id, id))
  return f
}

/** Deletes the file row and returns its object key, so the caller can remove the object. */
export async function deleteFile(ex: Executor, id: string) {
  const [f] = await ex
    .delete(files)
    .where(eq(files.id, id))
    .returning({ objectKey: files.objectKey })
  return f?.objectKey
}
