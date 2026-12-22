import { z } from "zod"

export const DESIGNATIONS = [
  "Lecturer",
  "Assistant Professor",
  "Associate Professor",
  "Professor",
]

const designation = z.string().trim().min(2, "Choose a designation.").max(80)

export const supervisorProfileInput = z.object({
  designation,
  placesPerSession: z.coerce.number().int().min(4).max(12),
  bio: z
    .string()
    .trim()
    .max(200, "Keep it under 200 characters.")
    .optional()
    .transform((v) => v || undefined),
})
export type SupervisorProfileInput = z.infer<typeof supervisorProfileInput>
