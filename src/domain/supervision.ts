import { z } from "zod"

const id = z.string().min(1).max(64)
const note = z
  .string()
  .trim()
  .min(10, "Write at least 10 characters.")
  .max(1000, "Use at most 1,000 characters.")

export const declineReason = z
  .string()
  .trim()
  .min(10, "Write at least 10 characters.")
  .max(500, "Use at most 500 characters.")

export const confirmStudentInput = z.object({ requestId: id, studentId: id })
export const declineInput = z.object({ requestId: id, reason: declineReason })
export const noteInput = z.object({ researchId: id, note })
export const approveInput = z.object({
  researchId: id,
  allowBlocked: z.boolean().optional(),
  permissionReason: z
    .string()
    .trim()
    .min(20, "Write at least 20 characters.")
    .max(500, "Use at most 500 characters.")
    .optional(),
})

export type ApproveInput = z.infer<typeof approveInput>
export type NoteInput = z.infer<typeof noteInput>
