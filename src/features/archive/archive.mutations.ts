import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ARCHIVE_BATCH_SIZE } from "@/domain/archive"
import { uploadFile } from "@/lib/upload"
import {
  addArchiveBatchFn,
  finishArchiveImportFn,
  undoArchiveImportFn,
} from "./archive.functions"
import { archiveKeys } from "./archive.queries"
import type { NumberedArchiveRow } from "@/domain/archive"

export function useUndoImport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (importId: string) =>
      undoArchiveImportFn({ data: { importId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: archiveKeys.all }),
  })
}

/**
 * Sends the rows in batches of 200 from `offset`, then finishes the import. `sent` counts rows
 * the server has, so a reload can carry on from the last finished batch.
 */
export function useImportRunner() {
  const qc = useQueryClient()
  const [sent, setSent] = useState(0)
  const mutation = useMutation({
    mutationFn: async (input: {
      importId: string
      rows: Array<NumberedArchiveRow>
      offset: number
    }) => {
      const { importId, rows } = input
      for (let offset = input.offset; offset < rows.length;) {
        const batch = rows.slice(offset, offset + ARCHIVE_BATCH_SIZE)
        await addArchiveBatchFn({ data: { importId, offset, rows: batch } })
        offset += batch.length
        setSent(offset)
      }
      await finishArchiveImportFn({ data: { importId } })
    },
    onSettled: () => qc.invalidateQueries({ queryKey: archiveKeys.all }),
  })
  return { ...mutation, sent }
}

/** Uploads one thesis PDF to its record. */
export const uploadThesisPdf = (researchId: string, file: File) =>
  uploadFile("thesis-pdf", file, undefined, { researchId })
