import { newId } from "@/domain/ids"
import { auditLog } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export async function writeAudit(
  ex: Executor,
  e: {
    actorId: string | null
    action: string
    subjectType: string
    subjectId: string
    instituteId?: string | null
    data?: Record<string, unknown>
  }
): Promise<void> {
  await ex.insert(auditLog).values({
    id: newId("aud"),
    ...e,
    instituteId: e.instituteId ?? null,
    data: e.data ?? null,
    createdAt: new Date(),
  })
}
