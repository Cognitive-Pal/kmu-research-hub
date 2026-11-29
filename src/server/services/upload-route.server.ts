import { hasRole } from "@/domain/authz"
import { AppError, toAppError } from "@/lib/app-error"
import { currentDeps } from "../deps.server"
import { loadViewer } from "../viewer.server"
import { receiveUpload } from "./uploads.server"
import type { UploadOptions } from "./uploads.server"
import type { Viewer } from "@/domain/authz"
import type { AppErrorCode } from "@/lib/app-error"

const MB = 1024 * 1024

/** What each upload kind accepts and who may send it. Thesis PDFs (plan 06) and request letters (plan 03) join here. */
const KINDS: Record<
  string,
  {
    authorise: (v: Viewer) => boolean
    options: (v: Viewer) => Omit<UploadOptions, "fileName">
  }
> = {
  "student-card": {
    authorise: (v) => hasRole(v, "student"),
    options: (v) => ({
      kind: "student_card",
      maxBytes: 5 * MB,
      allowed: ["image/jpeg", "image/png", "application/pdf"],
      instituteId:
        v.memberships.find((m) => m.role === "student")?.instituteId ?? null,
      uploadedBy: v.userId,
    }),
  },
}

const STATUS: Partial<Record<AppErrorCode, number>> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  PASSWORD_CHANGE_REQUIRED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
}

/**
 * POST /api/files/$kind?name=<file name>, raw file as the body.
 * Server routes skip the server-function CSRF middleware, so the origin is checked here.
 */
export async function handleFileUpload(
  request: Request,
  kind: string
): Promise<Response> {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new AppError("FORBIDDEN", "This upload came from another site.")
    const spec = KINDS[kind]
    if (!spec) throw new AppError("NOT_FOUND", "No such upload.")
    const viewer = await loadViewer()
    if (!viewer) throw new AppError("UNAUTHENTICATED", "Sign in to continue.")
    if (viewer.mustChangePassword)
      throw new AppError(
        "PASSWORD_CHANGE_REQUIRED",
        "Choose your own password first."
      )
    if (!spec.authorise(viewer))
      throw new AppError("FORBIDDEN", "You do not have access to this.")
    const fileName = new URL(request.url).searchParams.get("name") ?? "upload"
    const { fileId } = await receiveUpload(currentDeps(), request, {
      ...spec.options(viewer),
      fileName,
    })
    return Response.json({ fileId })
  } catch (error) {
    const e = toAppError(error)
    return Response.json(
      { code: e.code, message: e.message },
      { status: STATUS[e.code] ?? 500 }
    )
  }
}
