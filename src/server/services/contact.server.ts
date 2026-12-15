import { CONTACT_LIMITS } from "@/domain/directory"
import { newId } from "@/domain/ids"
import { AppError } from "@/lib/app-error"
import { hashToken } from "../crypto/tokens.server"
import { appEnv } from "../env.server"
import { contactMessage } from "../mail/templates.server"
import {
  countFromIpSince,
  countToRecipientSince,
  lockContactMessages,
  logContactMessage,
} from "../repos/contact-messages.server"
import { listedPerson } from "../repos/directory.server"
import { verifyHuman } from "../turnstile.server"
import type { ContactInput } from "@/domain/directory"
import type { Deps } from "../deps.server"

const HOUR = 3_600_000

/**
 * Public. The receiver's address is read and used here only; the browser never sees it.
 * The message is logged before it is mailed, so every mail that goes out has its reference
 * on record and a failed send still counts towards the limits.
 */
export async function sendContactMessage(
  deps: Deps,
  input: ContactInput,
  ip: string | null
): Promise<void> {
  await verifyHuman(deps, input.turnstileToken, ip)
  const person = await listedPerson(deps.db, input.recipientId)
  if (!person)
    throw new AppError("NOT_FOUND", "This person is not taking messages.")
  const { recipientId, senderName, senderEmail, subject, message } = input
  const id = newId("msg")
  await logWithinLimits(deps, {
    id,
    recipientId,
    senderName,
    senderEmail,
    ipHash: await hashToken(
      `contact:${ip ?? "unknown"}`,
      appEnv().TOKEN_PEPPER
    ),
    createdAt: deps.ports.now(),
  })
  await deps.ports.mailer.send({
    to: person.email,
    replyTo: senderEmail,
    ...contactMessage({
      recipientName: person.name,
      senderName,
      senderEmail,
      subject,
      message,
      reference: id,
    }),
  })
}

async function logWithinLimits(
  deps: Deps,
  row: Parameters<typeof logContactMessage>[1]
) {
  const ago = (hours: number) =>
    new Date(row.createdAt.getTime() - hours * HOUR)
  await deps.db.transaction(async (tx) => {
    await lockContactMessages(tx)
    const fromIp = await countFromIpSince(tx, row.ipHash, ago(1))
    const toPerson = await countToRecipientSince(tx, row.recipientId, ago(24))
    if (
      fromIp >= CONTACT_LIMITS.perIpPerHour ||
      toPerson >= CONTACT_LIMITS.perRecipientPerDay
    )
      throw new AppError(
        "RATE_LIMITED",
        "Too many messages. Please try again later."
      )
    await logContactMessage(tx, row)
  })
}
