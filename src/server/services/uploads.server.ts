import { newId } from "@/domain/ids"
import { AppError } from "@/lib/app-error"
import { insertFile } from "../repos/files.server"
import { sniffType } from "../storage/sniff.server"
import type { Deps } from "../deps.server"
import type { FileRow } from "../repos/files.server"
import type { FileType } from "../storage/sniff.server"

const EXTENSION: Record<FileType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
}
const megabytes = (n: number) => `${Math.round(n / 1024 / 1024)} MB`

export type UploadOptions = {
  kind: FileRow["kind"]
  maxBytes: number
  allowed: Array<FileType>
  instituteId: string | null
  uploadedBy: string | null
  fileName: string
}

/** Reads the raw request body up to the limit, checks the real file type, stores it and records it. */
export async function receiveUpload(
  deps: Deps,
  req: Request,
  opts: UploadOptions
): Promise<{ fileId: string }> {
  const tooBig = () =>
    new AppError(
      "VALIDATION",
      `This file is too big. The limit is ${megabytes(opts.maxBytes)}.`
    )
  if (!req.body) throw new AppError("VALIDATION", "Choose a file to upload.")
  if (Number(req.headers.get("content-length") ?? 0) > opts.maxBytes)
    throw tooBig()

  const bytes = await readAtMost(req.body, opts.maxBytes, tooBig)
  if (!bytes.length)
    throw new AppError("VALIDATION", "Choose a file to upload.")
  const type = sniffType(bytes.subarray(0, 16))
  if (!type || !opts.allowed.includes(type))
    throw new AppError(
      "VALIDATION",
      opts.allowed.length === 1
        ? "Upload a PDF file."
        : "Upload a PDF, JPG or PNG file."
    )

  const sha256 = [
    ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  ]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("")
  const fileId = newId("fil")
  const objectKey = `${opts.kind}/${fileId}.${EXTENSION[type]}`
  await deps.ports.storage.put(objectKey, bytes, type)
  await insertFile(deps.db, {
    id: fileId,
    kind: opts.kind,
    objectKey,
    fileName: opts.fileName.slice(0, 200),
    contentType: type,
    sizeBytes: bytes.length,
    sha256,
    instituteId: opts.instituteId,
    uploadedBy: opts.uploadedBy,
    createdAt: new Date(),
  })
  return { fileId }
}

/** Stops reading as soon as the body passes the limit; Content-Length can lie. */
async function readAtMost(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
  tooBig: () => Error
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Array<Uint8Array> = []
  let size = 0
  const reader = body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > maxBytes) {
      await reader.cancel()
      throw tooBig()
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const c of chunks) {
    bytes.set(c, offset)
    offset += c.length
  }
  return bytes
}
