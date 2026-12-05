import { requireRole } from "@/domain/authz"
import { pdfFileName } from "@/domain/library"
import { AppError } from "@/lib/app-error"
import { writeAudit } from "../repos/audit.server"
import { deleteFile } from "../repos/files.server"
import { libraryPdf, setResearchPdf } from "../repos/library.server"
import { getRules } from "../repos/rules.server"
import { canDownloadPdf } from "./library.server"
import type { Viewer } from "@/domain/authz"
import type { Deps } from "../deps.server"

const LINK_SECONDS = 300

const notFound = () =>
  new AppError("NOT_FOUND", "We could not find this thesis in the library.")

/** A 5-minute download link for a library record's thesis PDF, after the R10 permission check. */
export async function pdfDownloadLink(
  deps: Deps,
  viewer: Viewer | null,
  researchId: string
): Promise<{ url: string; expiresInSeconds: typeof LINK_SECONDS }> {
  const [record, rules] = await Promise.all([
    libraryPdf(deps.db, researchId),
    getRules(deps.db),
  ])
  if (!record) throw notFound()
  if (!canDownloadPdf(rules, viewer))
    throw viewer
      ? new AppError(
          "FORBIDDEN",
          "The full thesis is for KMU students and staff."
        )
      : new AppError(
          "UNAUTHENTICATED",
          "Sign in with your Research Hub account to download the full thesis."
        )
  if (!record.objectKey)
    throw new AppError("NOT_FOUND", "This thesis has no PDF yet.")

  const url = await deps.ports.storage.presignGet(record.objectKey, {
    expiresIn: LINK_SECONDS,
    fileName: pdfFileName(record.researchCode, record.title),
  })
  await writeAudit(deps.db, {
    actorId: viewer?.userId ?? null,
    action: "pdf.downloaded",
    subjectType: "research",
    subjectId: record.id,
    instituteId: record.instituteId,
  })
  return { url, expiresInSeconds: LINK_SECONDS }
}

/** Only the record's own institute admin may upload its thesis PDF. Returns the institute. */
export async function thesisPdfTarget(
  deps: Deps,
  viewer: Viewer,
  researchId: string
): Promise<string> {
  const record = await libraryPdf(deps.db, researchId)
  if (!record) throw notFound()
  requireRole(viewer, "institute_admin", record.instituteId)
  return record.instituteId
}

/** Attaches an uploaded PDF to the record, then deletes the file it replaced. */
export async function attachThesisPdf(
  deps: Deps,
  viewer: Viewer,
  researchId: string,
  fileId: string
): Promise<void> {
  const oldKey = await deps.db.transaction(async (tx) => {
    const old = await setResearchPdf(tx, researchId, fileId)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "pdf.attached",
      subjectType: "research",
      subjectId: researchId,
      data: { fileId, replaced: old },
    })
    return old ? deleteFile(tx, old) : undefined
  })
  if (oldKey) await deps.ports.storage.delete(oldKey)
}
