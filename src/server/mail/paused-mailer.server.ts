import type { MailerPort } from "../ports.server"

/**
 * Used while no RESEND_API_KEY is set: mail is dropped and only the recipient and
 * subject are logged. The body is never logged because it can hold tokens and links.
 */
export function pausedMailer(): MailerPort {
  return {
    async send({ to, subject }) {
      console.warn(`[mail] paused, not sent: "${subject}" to ${to}`)
    },
  }
}
