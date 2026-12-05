import { hasRole } from "@/domain/authz"
import { AppError, toAppError } from "@/lib/app-error"
import { currentDeps } from "../deps.server"
import { getPorts } from "../ports.server"
import { enforceRateLimit } from "../rate-limit.server"
import { loadViewer } from "../viewer.server"
import { attachThesisPdf, thesisPdfTarget } from "./pdf.server"
import { receiveUpload } from "./uploads.server"
import type { UploadOptions } from "./uploads.server"
import type { Role, Viewer } from "@/domain/authz"
import type { AppErrorCode } from "@/lib/app-error"

const MB = 1024 * 1024

/** The signed-in viewer, with a chosen password and the role, or an error. */
async function signedIn(role: Role): Promise<Viewer> {
  const viewer = await loadViewer()
  if (!viewer) throw new AppError("UNAUTHENTICATED", "Sign in to continue.")
  if (viewer.mustChangePassword)
    throw new AppError(
      "PASSWORD_CHANGE_REQUIRED",
      "Choose your own password first."
    )
  if (!hasRole(viewer, role))
    throw new AppError("FORBIDDEN", "You do not have access to this.")
  return viewer
}

type Upload = {
  options: Omit<UploadOptions, "fileName">
  /** Runs once the file is stored, e.g. to attach it to a record. */
  after?: (fileId: string) => Promise<void>
}

/**
 * What each upload kind accepts and who may send it. `prepare` throws when the sender may not
 * upload, and otherwise says where the file goes.
 */
const KINDS: Record<string, (request: Request) => Promise<Upload>> = {
  "student-card": async () => {
    const v = await signedIn("student")
    return {
      options: {
        kind: "student_card",
        maxBytes: 5 * MB,
        allowed: ["image/jpeg", "image/png", "application/pdf"],
        instituteId:
          v.memberships.find((m) => m.role === "student")?.instituteId ?? null,
        uploadedBy: v.userId,
      },
    }
  },
  "authorisation-letter": async (request) => {
    const token = request.headers.get("x-turnstile-token") ?? ""
    const ip = request.headers.get("cf-connecting-ip")
    await enforceRateLimit("form", ip ?? "unknown")
    if (!token || !(await getPorts().turnstile.verify(token, ip)))
      throw new AppError(
        "VALIDATION",
        "Please complete the check and try again."
      )
    return {
      options: {
        kind: "authorisation_letter",
        maxBytes: 10 * MB,
        allowed: ["application/pdf"],
        instituteId: null,
        uploadedBy: null,
      },
    }
  },
  /** POST /api/files/thesis-pdf?researchId=…&name=… by the record's institute admin. */
  "thesis-pdf": async (request) => {
    const v = await signedIn("institute_admin")
    const researchId = new URL(request.url).searchParams.get("researchId") ?? ""
    const instituteId = await thesisPdfTarget(currentDeps(), v, researchId)
    return {
      options: {
        kind: "thesis_pdf",
        maxBytes: 25 * MB,
        allowed: ["application/pdf"],
        instituteId,
        uploadedBy: v.userId,
      },
      after: (fileId) => attachThesisPdf(currentDeps(), v, researchId, fileId),
    }
  },
}

const STATUS: Partial<Record<AppErrorCode, number>> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  PASSWORD_CHANGE_REQUIRED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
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
    const prepare = KINDS[kind]
    if (!prepare) throw new AppError("NOT_FOUND", "No such upload.")
    const upload = await prepare(request)
    const fileName = new URL(request.url).searchParams.get("name") ?? "upload"
    const { fileId } = await receiveUpload(currentDeps(), request, {
      ...upload.options,
      fileName,
    })
    await upload.after?.(fileId)
    return Response.json({ fileId })
  } catch (error) {
    const e = toAppError(error)
    return Response.json(
      { code: e.code, message: e.message },
      { status: STATUS[e.code] ?? 500 }
    )
  }
}
