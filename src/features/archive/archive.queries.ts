import { queryOptions } from "@tanstack/react-query"
import {
  archiveImportFn,
  archiveImportsFn,
  archivePdfsFn,
} from "./archive.functions"

export const archiveKeys = {
  all: ["archive"] as const,
  list: (instituteId: string) => ["archive", "list", instituteId] as const,
  one: (importId: string) => ["archive", "import", importId] as const,
  pdfs: (importId: string) => ["archive", "pdfs", importId] as const,
}

export const archiveImportsQuery = (instituteId: string) =>
  queryOptions({
    queryKey: archiveKeys.list(instituteId),
    queryFn: () => archiveImportsFn({ data: { instituteId } }),
  })

export const archiveImportQuery = (importId: string) =>
  queryOptions({
    queryKey: archiveKeys.one(importId),
    queryFn: () => archiveImportFn({ data: { importId } }),
  })

export const archivePdfsQuery = (importId: string) =>
  queryOptions({
    queryKey: archiveKeys.pdfs(importId),
    queryFn: () => archivePdfsFn({ data: { importId } }),
  })

export type ArchiveImport = Awaited<ReturnType<typeof archiveImportFn>>
