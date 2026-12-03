import { hasRole } from "@/domain/authz"
import { AppError, toAppError } from "@/lib/app-error"
import { currentDeps } from "../deps.server"
import { getPorts } from "../ports.server"
import { loadViewer } from "../viewer.server"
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

/**
 * What each upload kind accepts and who may send it. `check` throws when the sender may not
 * upload; it returns the viewer, or null for a public upload. Thesis PDFs join in plan 06.
 */
const KINDS: Record<
  string,
  {
    check: (request: Request) => Promise<Viewer | null>
    options: (v: Viewer | null) => Omit<UploadOptions, "fileName">
  }
> = {
  "student-card": {
    check: () => signedIn("student"),
    options: (v) => ({
      kind: "student_card",
      maxBytes: 5 * MB,
      allowed: ["image/jpeg", "image/png", "application/pdf"],
      instituteId:
        v?.memberships.find((m) => m.role === "student")?.instituteId ?? null,
      uploadedBy: v?.userId ?? null,
    }),
  },
  "authorisation-letter": {
    check: async (request) => {
      const token = request.headers.get("x-turnstile-token") ?? ""
      const ip = request.headers.get("cf-connecting-ip")
      if (!token || !(await getPorts().turnstile.verify(token, ip)))
        throw new AppError(
          "VALIDATION",
          "Please complete the check and try again."
        )
      return null
    },
    options: () => ({
      kind: "authorisation_letter",
      maxBytes: 10 * MB,
      allowed: ["application/pdf"],
      instituteId: null,
      uploadedBy: null,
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
    const viewer = await spec.check(request)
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
