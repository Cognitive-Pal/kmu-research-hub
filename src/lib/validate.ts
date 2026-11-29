import type { z } from "zod"

/**
 * Server-function validator. TanStack turns a failed Standard Schema check into a plain Error,
 * which toAppError would hide as INTERNAL; parsing here throws the ZodError itself, so the
 * caller gets VALIDATION with field issues.
 */
export const validate = <TSchema extends z.ZodType>(schema: TSchema) => ({
  parse: (data: z.input<TSchema>): z.output<TSchema> => schema.parse(data),
})
