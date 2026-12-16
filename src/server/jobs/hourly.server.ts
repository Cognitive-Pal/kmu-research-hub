import { CONTACT_LIMITS } from "@/domain/directory"
import { purgeContactMessages } from "../repos/contact-messages.server"
import { remindStaleRequests } from "./research.jobs.server"
import { expireInvitations } from "./team.jobs.server"
import type { Db } from "../db/client.server"
import type { Ports } from "../ports.server"

/** Reminders, expiries and clean-up, on every cron run (hourly, production only). */
export async function runHourlyTasks(db: Db, ports: Ports): Promise<void> {
  await remindStaleRequests(db, ports.now())
  await expireInvitations(db, ports.now())
  await purgeContactMessages(
    db,
    new Date(ports.now().getTime() - CONTACT_LIMITS.keepDays * 86_400_000)
  )
}
