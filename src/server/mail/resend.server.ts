import type { MailerPort } from "../ports.server"

export function resendMailer(cfg: {
  apiKey: string
  from: string
}): MailerPort {
  return {
    async send({ to, subject, text, html, replyTo }) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${cfg.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [to],
          subject,
          text,
          ...(html && { html }),
          ...(replyTo && { reply_to: [replyTo] }),
        }),
      })
      if (!res.ok)
        throw new Error(
          `[mail] Resend ${res.status}: ${await res.text().catch(() => "")}`
        )
    },
  }
}
