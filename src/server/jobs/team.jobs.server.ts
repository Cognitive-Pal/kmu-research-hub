import { appEnv } from "../env.server"
import { invitationExpired } from "../mail/templates.server"
import { lockExpiredInvitations, updateMember } from "../repos/members.server"
import { getProfile } from "../repos/people.server"
import { getResearch, insertEvent } from "../repos/research.server"
import { enqueueJob } from "./jobs.server"
import type { Db } from "../db/client.server"

/** Expires unanswered co-author invitations and tells each lead that the place is free again. */
export async function expireInvitations(db: Db, now: Date): Promise<void> {
  const origin = appEnv().APP_ORIGIN
  await db.transaction(async (tx) => {
    for (const m of await lockExpiredInvitations(tx, now)) {
      await updateMember(tx, m.id, { status: "expired" })
      const [r, student] = await Promise.all([
        getResearch(tx, m.researchId),
        getProfile(tx, m.userId),
      ])
      const name = student?.fullName ?? "A student"
      await insertEvent(tx, {
        researchId: m.researchId,
        actorId: null,
        kind: "invitation_expired",
        data: { userId: m.userId, name },
      })
      const lead = r?.leadStudentId
        ? await getProfile(tx, r.leadStudentId)
        : undefined
      if (lead)
        await enqueueJob(tx, "email", {
          to: lead.email,
          ...invitationExpired({
            leadName: lead.fullName,
            studentName: name,
            link: `${origin}/my-research/${m.researchId}/team`,
          }),
        })
    }
  })
}
