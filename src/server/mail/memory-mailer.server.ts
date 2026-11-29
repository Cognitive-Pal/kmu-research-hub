import type { MailerPort } from "../ports.server"

type Mail = Parameters<MailerPort["send"]>[0]

/** In-memory MailerPort for tests: every sent message lands in `outbox`. */
export function memoryMailer() {
  const outbox: Array<Mail> = []
  const port: MailerPort = {
    async send(m) {
      outbox.push(m)
    },
  }
  return Object.assign(port, { outbox })
}
