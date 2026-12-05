import { toAppError } from "./app-error"
import type { z } from "zod"

/**
 * Server-function validator. TanStack turns a failed Standard Schema check into a plain Error,
 * which toAppError would hide as INTERNAL; parsing here throws the ZodError itself, so the
 * caller gets VALIDATION with field issues.
 */
export const validate = <TSchema extends z.ZodType>(schema: TSchema) => ({
  parse: (data: z.input<TSchema>): z.output<TSchema> => schema.parse(data),
})

/** For services that validate inside: a failed parse becomes VALIDATION with field issues. */
export function parseInput<TSchema extends z.ZodType>(
  schema: TSchema,
  data: unknown
): z.output<TSchema> {
  const r = schema.safeParse(data)
  if (!r.success) throw toAppError(r.error)
  return r.data
}
