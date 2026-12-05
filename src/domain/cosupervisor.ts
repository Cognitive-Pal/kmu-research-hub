import { z } from "zod"

const id = z.string().min(1).max(64)

export const researchIdInput = z.object({ researchId: id })
export const searchCoSupervisorsInput = z.object({
  researchId: id,
  query: z.string().trim().max(80),
})
export const addKmuCoSupervisorInput = z.object({ researchId: id, userId: id })
export const outsideCoSupervisorInput = z.object({
  researchId: id,
  name: z.string().trim().min(3, "Enter the full name.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.").max(254)),
  organisation: z.string().trim().min(2, "Enter the organisation.").max(200),
  designation: z.string().trim().min(2, "Enter the designation.").max(120),
  reason: z
    .string()
    .trim()
    .min(20, "Write at least 20 characters.")
    .max(500, "Use at most 500 characters."),
})
export const decideOutsideInput = z.object({
  requestId: id,
  decision: z.enum(["approve", "refuse"]),
  // An empty note is no note.
  note: z
    .string()
    .trim()
    .max(500, "Use at most 500 characters.")
    .optional()
    .transform((v) => v || undefined),
})

export type OutsideCoSupervisorInput = z.input<typeof outsideCoSupervisorInput>
