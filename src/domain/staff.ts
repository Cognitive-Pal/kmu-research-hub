import { z } from "zod"

export const DESIGNATIONS = [
  "Lecturer",
  "Assistant Professor",
  "Associate Professor",
  "Professor",
  "Demonstrator",
  "Teaching Assistant",
  "Clinical Supervisor",
  "Visiting Faculty",
  "Co Supervisor",
  "Other",
]

const PLACES_RANGE = "Enter a whole number, 1 or more."
/** The largest value the Postgres integer column can store; not a product limit. */
const PG_INT_MAX = 2_147_483_647

const designation = z.string().trim().min(2, "Choose a designation.").max(80)

export const supervisorProfileInput = z.object({
  designation,
  placesPerSession: z.coerce
    .number(PLACES_RANGE)
    .int(PLACES_RANGE)
    .min(1, PLACES_RANGE)
    .max(PG_INT_MAX, PLACES_RANGE),
  bio: z
    .string()
    .trim()
    .max(200, "Keep it under 200 characters.")
    .optional()
    .transform((v) => v || undefined),
})
export type SupervisorProfileInput = z.infer<typeof supervisorProfileInput>
