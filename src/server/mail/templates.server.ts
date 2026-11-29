/** Email texts. Each returns a plain-text body and a simple HTML version with the same words and one button. */
export type Mail = { subject: string; text: string; html: string }

const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!
  )

function mail(m: {
  subject: string
  paragraphs: Array<string>
  button: { label: string; link: string }
  after: Array<string>
}): Mail {
  const text = [
    ...m.paragraphs,
    `${m.button.label}: ${m.button.link}`,
    ...m.after,
  ].join("\n\n")
  const p = (s: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:24px">${escape(s)}</p>`
  const html = `<div style="font-family:system-ui,sans-serif;color:#1c1f1d;max-width:560px">
${m.paragraphs.map(p).join("\n")}
<p style="margin:0 0 16px"><a href="${escape(m.button.link)}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#1f5c4a;color:#fff;text-decoration:none;font-weight:600">${escape(m.button.label)}</a></p>
${m.after.map(p).join("\n")}
</div>`
  return { subject: m.subject, text, html }
}

export function supervisorInvitation(v: {
  name: string
  adminName: string
  instituteCode: string
  link: string
  days: number
}): Mail {
  const code = v.instituteCode
  return mail({
    subject: "You are invited to supervise research on Research Hub",
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `${v.adminName}, the ${code} admin, has added you as a supervisor on Research Hub. Students at ${code} can now choose you as their supervisor, and you accept or decline each request.`,
    ],
    button: { label: "Set your password", link: v.link },
    after: [
      `This link works for ${v.days} days. If it expires, ask the ${code} admin to send a new one.`,
      `You received this because your email is on the ${code} faculty list. If you are not ${v.name}, ignore this email.`,
    ],
  })
}

export function adminInvitation(v: {
  name: string
  inviterName: string
  /** Null for a KMU admin. */
  instituteCode: string | null
  link: string
  days: number
}): Mail {
  const what = v.instituteCode
    ? `the ${v.instituteCode} admin on Research Hub. You will add supervisors, set up programs and import past theses for ${v.instituteCode}.`
    : "a KMU admin on Research Hub. You will add institutes, review join requests and set the university rules."
  return mail({
    subject: v.instituteCode
      ? `You are invited to run ${v.instituteCode} on Research Hub`
      : "You are invited to Research Hub as a KMU admin",
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `${v.inviterName} has added you as ${what}`,
    ],
    button: { label: "Set your password", link: v.link },
    after: [
      `This link works for ${v.days} days. If it expires, ask ${v.inviterName} to send a new one.`,
      `If you are not ${v.name}, ignore this email.`,
    ],
  })
}
