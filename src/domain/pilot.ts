import { z } from "zod"
import { addInstituteInput, newFocalInput, programInput } from "./institutes"

/** The pilot file read by `scripts/seed-pilot.ts`. Real names and emails stay out of the repo. */
export const pilotFile = z.object({
  /** The KMU admin the seed acts as, for the audit log and the invitation emails. */
  actorEmail: z.email().max(254),
  institutes: z
    .array(
      addInstituteInput.extend({
        focal: newFocalInput,
        programs: z.array(programInput).min(1).max(30),
      })
    )
    .min(1),
})
export type PilotFile = z.infer<typeof pilotFile>
