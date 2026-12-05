import { AppError } from "@/lib/app-error"
import type { AppErrorCode } from "@/lib/app-error"

type UploadReply = { fileId?: string; code?: AppErrorCode; message?: string }

/** Sends one file to /api/files/<kind> and returns its id. Errors come back as AppError. */
export async function uploadFile(
  kind: string,
  file: File,
  headers?: Record<string, string>,
  params: Record<string, string> = {}
): Promise<string> {
  const query = new URLSearchParams({ name: file.name, ...params })
  let res: Response
  try {
    res = await fetch(`/api/files/${kind}?${query}`, {
      method: "POST",
      body: file,
      headers,
    })
  } catch {
    throw new AppError(
      "INTERNAL",
      "The upload did not go through. Check your connection and try again."
    )
  }
  const body: UploadReply = await res.json<UploadReply>().catch(() => ({}))
  if (!res.ok || !body.fileId)
    throw new AppError(
      body.code ?? "INTERNAL",
      body.message ?? "The upload did not go through. Try again."
    )
  return body.fileId
}
