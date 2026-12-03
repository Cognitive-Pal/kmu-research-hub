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
  button?: { label: string; link: string }
  after?: Array<string>
}): Mail {
  const after = m.after ?? []
  const text = [
    ...m.paragraphs,
    ...(m.button ? [`${m.button.label}: ${m.button.link}`] : []),
    ...after,
  ].join("\n\n")
  const p = (s: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:24px">${escape(s)}</p>`
  const html = `<div style="font-family:system-ui,sans-serif;color:#1c1f1d;max-width:560px">
${m.paragraphs.map(p).join("\n")}
${m.button ? `<p style="margin:0 0 16px"><a href="${escape(m.button.link)}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#1f5c4a;color:#fff;text-decoration:none;font-weight:600">${escape(m.button.label)}</a></p>` : ""}
${after.map(p).join("\n")}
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
      ? `Set up ${v.instituteCode} on Research Hub`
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

export function requestReceived(v: {
  name: string
  instituteName: string
  ref: string
}): Mail {
  return mail({
    subject: `We received your request ${v.ref}`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `KMU has received the request for ${v.instituteName} to join Research Hub. Your reference is ${v.ref}.`,
      "KMU usually reviews a request within 5 working days and may contact the head of institute to confirm. Nothing is public until KMU approves. If KMU approves, you get an invitation to set up the institute.",
    ],
  })
}

export function requestChangesAsked(v: {
  name: string
  ref: string
  note: string
  link: string
}): Mail {
  return mail({
    subject: `KMU asks for changes to request ${v.ref}`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `KMU has looked at request ${v.ref} and asks for these changes:`,
      v.note,
    ],
    button: { label: "Update the request", link: v.link },
    after: [
      "The link opens your request with the details you sent. It works once.",
    ],
  })
}

export function requestDeclined(v: {
  name: string
  instituteName: string
  ref: string
  note: string
}): Mail {
  return mail({
    subject: `Request ${v.ref} was not approved`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `KMU has decided not to add ${v.instituteName} to Research Hub for now. The reason given:`,
      v.note,
    ],
  })
}

export function instituteLive(v: { code: string; name: string }): Mail {
  return mail({
    subject: `${v.code} is live on Research Hub`,
    paragraphs: [
      `${v.name} (${v.code}) has finished setup and is now live. Its students can register and send research to its supervisors.`,
    ],
  })
}
