import { createSerializationAdapter } from "@tanstack/react-router"
import { ZodError } from "zod"

export const APP_ERROR_CODES = [
  "VALIDATION",
  "NOT_FOUND",
  "CONFLICT",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "RATE_LIMITED",
  "INTERNAL",
] as const
export type AppErrorCode = (typeof APP_ERROR_CODES)[number]

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly issues: Record<string, string>
  constructor(
    code: AppErrorCode,
    message: string,
    issues: Record<string, string> = {}
  ) {
    super(message)
    this.name = "AppError"
    this.code = code
    this.issues = issues
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError

const codeOf = (e: unknown): string | undefined =>
  typeof e === "object" &&
  e !== null &&
  "code" in e &&
  typeof e.code === "string"
    ? e.code
    : undefined

/** Drizzle wraps driver errors; the Postgres SQLSTATE is on `cause`. */
export const pgCode = (e: unknown): string | undefined =>
  codeOf(e) ??
  (typeof e === "object" && e !== null && "cause" in e
    ? codeOf(e.cause)
    : undefined)

/** The constraint a Postgres error names, such as a unique index, unwrapped like pgCode. */
export const pgConstraint = (e: unknown): string | undefined => {
  const of = (x: unknown) =>
    typeof x === "object" &&
    x !== null &&
    "constraint" in x &&
    typeof x.constraint === "string"
      ? x.constraint
      : undefined
  return (
    of(e) ??
    (typeof e === "object" && e !== null && "cause" in e
      ? of(e.cause)
      : undefined)
  )
}

export function toAppError(e: unknown): AppError {
  if (isAppError(e)) return e
  if (e instanceof ZodError) {
    const issues: Record<string, string> = {}
    for (const i of e.issues) {
      issues[i.path.join(".") || "_"] ??= i.message
      // A problem inside a list ("keywords.2") also shows on the list's own field.
      if (i.path.length > 1) issues[String(i.path[0])] ??= i.message
    }
    return new AppError("VALIDATION", "Check the highlighted fields.", issues)
  }
  const code = pgCode(e)
  if (code === "23505") return new AppError("CONFLICT", "This already exists.")
  if (code === "40001" || code === "40P01")
    return new AppError("CONFLICT", "Someone else changed this. Try again.")
  console.error("[error]", e)
  return new AppError(
    "INTERNAL",
    "Something went wrong. Try again in a minute."
  )
}

export const appErrorAdapter = createSerializationAdapter({
  key: "app-error",
  test: (v): v is AppError => v instanceof AppError,
  toSerializable: (e) => ({
    code: e.code,
    message: e.message,
    issues: e.issues,
  }),
  fromSerializable: (v) => new AppError(v.code, v.message, v.issues),
})
