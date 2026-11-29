import { and, eq } from "drizzle-orm"
import { files } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export type FileRow = typeof files.$inferSelect

export async function insertFile(ex: Executor, f: FileRow) {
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
