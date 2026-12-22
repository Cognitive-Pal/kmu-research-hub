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

/** Our own reset email: Supabase only makes the token, so its templates and SMTP stay unused. */
export function passwordReset(v: { link: string }): Mail {
  return mail({
    subject: "Choose a new Research Hub password",
    paragraphs: [
      "Assalam-o-Alaikum,",
      "Someone asked to reset the password for this email on Research Hub.",
    ],
    button: { label: "Choose a new password", link: v.link },
    after: [
      "This link works once, for one hour. If you did not ask for it, ignore this email: your password stays the same.",
    ],
  })
}

/** A message from the people directory. The receiver's address is never shown to the sender. */
export function contactMessage(v: {
  recipientName: string
  senderName: string
  senderEmail: string
  subject: string
  message: string
  reference: string
}): Mail {
  return mail({
    subject: v.subject,
    paragraphs: [
      `Assalam-o-Alaikum ${v.recipientName},`,
      `${v.senderName} (${v.senderEmail}) sent you this message through the KMU Research Hub people directory:`,
      // One paragraph per line, because HTML mail would run the lines together.
      ...v.message.split(/\s*\n\s*/),
      `Reply to this email to answer ${v.senderName} directly.`,
    ],
    after: [
      "Your email address was not shown to them. To stop messages, turn off 'Show me in the public directory' in your profile.",
      `To report misuse, forward this email to the KMU admin. It carries reference ${v.reference}.`,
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

export function newSupervisionRequest(v: {
  supervisorName: string
  studentName: string
  title: string
  band: string
  score: number
  link: string
}): Mail {
  return mail({
    subject: `New supervision request from ${v.studentName}`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.supervisorName},`,
      `${v.studentName} has asked you to supervise this research:`,
      v.title,
      `Duplication check: ${v.band} (${v.score}%).`,
      "Confirm the student is yours, then accept or decline the request.",
    ],
    button: { label: "Open the request", link: v.link },
  })
}

export function revisedTitleSent(v: {
  supervisorName: string
  studentName: string
  title: string
  link: string
}): Mail {
  return mail({
    subject: `${v.studentName} sent a revised title`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.supervisorName},`,
      `${v.studentName} has revised the title as you asked:`,
      v.title,
    ],
    button: { label: "Review the title", link: v.link },
  })
}

export function requestAcceptedMail(v: {
  studentName: string
  supervisorName: string
  title: string
  link: string
}): Mail {
  return mail({
    subject: `${v.supervisorName} accepted your request`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `${v.supervisorName} has accepted your request to supervise "${v.title}". The next step is title approval.`,
    ],
    button: { label: "Open your research", link: v.link },
  })
}

export function requestDeclinedMail(v: {
  studentName: string
  supervisorName: string
  title: string
  reason: string
  link: string
}): Mail {
  return mail({
    subject: `${v.supervisorName} declined your request`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `${v.supervisorName} has declined your request for "${v.title}". The reason given:`,
      v.reason,
      "Your research is back in draft. You can choose another supervisor.",
    ],
    button: { label: "Open your research", link: v.link },
  })
}

export function titleApprovedMail(v: {
  studentName: string
  researchCode: string
  title: string
  link: string
}): Mail {
  return mail({
    subject: `Your title is approved: ${v.researchCode}`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `Your title "${v.title}" is approved. Your Research ID is ${v.researchCode}. It is permanent: use it on your synopsis and thesis.`,
    ],
    button: { label: "Open your research", link: v.link },
  })
}

export function revisionAskedMail(v: {
  studentName: string
  supervisorName: string
  title: string
  note: string
  link: string
}): Mail {
  return mail({
    subject: `${v.supervisorName} asks for a revision`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `${v.supervisorName} has asked you to revise "${v.title}":`,
      v.note,
      "Edit the title, run the check again and send it back.",
    ],
    button: { label: "Revise your research", link: v.link },
  })
}

export function titleRejectedMail(v: {
  studentName: string
  supervisorName: string
  title: string
  note: string
  link: string
}): Mail {
  return mail({
    subject: `Your title was not approved`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `${v.supervisorName} did not approve "${v.title}". The reason given:`,
      v.note,
      "You can start a new research from your home page.",
    ],
    button: { label: "Go to Research Hub", link: v.link },
  })
}

export function requestReminder(v: {
  instituteCode: string
  days: number
  requests: Array<{ studentName: string; supervisorName: string; days: number }>
  link: string
}): Mail {
  const n = v.requests.length
  return mail({
    subject: `${n} supervision request${n === 1 ? "" : "s"} waiting more than ${v.days} days at ${v.instituteCode}`,
    paragraphs: [
      `These requests at ${v.instituteCode} have had no answer for more than ${v.days} days:`,
      ...v.requests.map(
        (r) => `${r.studentName} to ${r.supervisorName}: ${r.days} days`
      ),
      "A word with the supervisor usually helps.",
    ],
    button: { label: "Open the institute overview", link: v.link },
  })
}

export function coAuthorInvitation(v: {
  studentName: string
  leadName: string
  title: string
  days: number
  link: string
}): Mail {
  return mail({
    subject: `${v.leadName} invited you to join a research`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `${v.leadName} has invited you to join "${v.title}" as a co-author.`,
      `The invitation is open for ${v.days} days. You can be in one active research at a time.`,
    ],
    button: { label: "See the invitation", link: v.link },
  })
}

export function crossInstituteRequest(v: {
  leadName: string
  leadInstitute: string
  studentName: string
  studentInstitute: string
  title: string
  link: string
}): Mail {
  return mail({
    subject: `A student from ${v.studentInstitute} is invited to an ${v.leadInstitute} research`,
    paragraphs: [
      `${v.leadName} (${v.leadInstitute}) wants to add ${v.studentName} (${v.studentInstitute}) as a co-author of "${v.title}".`,
      "Students from different institutes can work together only when both institute admins agree.",
    ],
    button: { label: "Review the request", link: v.link },
  })
}

export function invitationAnswered(v: {
  leadName: string
  studentName: string
  joined: boolean
  title: string
  link: string
}): Mail {
  return mail({
    subject: v.joined
      ? `${v.studentName} joined your research`
      : `${v.studentName} declined your invitation`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.leadName},`,
      v.joined
        ? `${v.studentName} has joined "${v.title}".`
        : `${v.studentName} has declined your invitation to "${v.title}". The place is free again.`,
    ],
    button: { label: "Open your team", link: v.link },
  })
}

export function crossInstituteRefused(v: {
  leadName: string
  studentName: string
  adminName: string
  note: string | null
  link: string
}): Mail {
  return mail({
    subject: `${v.studentName} cannot join your research`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.leadName},`,
      `${v.adminName} did not agree to ${v.studentName} joining your research from another institute.`,
      ...(v.note ? ["The reason given:", v.note] : []),
      "The place is free again.",
    ],
    button: { label: "Open your team", link: v.link },
  })
}

export function invitationExpired(v: {
  leadName: string
  studentName: string
  link: string
}): Mail {
  return mail({
    subject: `${v.studentName}'s invitation expired`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.leadName},`,
      `${v.studentName}'s invitation expired. The place is free again.`,
    ],
    button: { label: "Open your team", link: v.link },
  })
}

export function coSupervisorAdded(v: {
  name: string
  supervisorName: string
  title: string
  link: string
}): Mail {
  return mail({
    subject: `${v.supervisorName} added you as co-supervisor`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `${v.supervisorName} has added you as co-supervisor of "${v.title}". You can read the research and comment. Decisions stay with the main supervisor.`,
    ],
    button: { label: "Open the research", link: v.link },
  })
}

export function coSupervisorJoinedMail(v: {
  studentName: string
  coSupervisorName: string
  title: string
  link: string
}): Mail {
  return mail({
    subject: `${v.coSupervisorName} is your co-supervisor`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.studentName},`,
      `${v.coSupervisorName} is now co-supervisor of "${v.title}". They can read your research and comment.`,
    ],
    button: { label: "Open your research", link: v.link },
  })
}

export function outsideCoSupervisorRequested(v: {
  supervisorName: string
  name: string
  organisation: string
  title: string
  reason: string
  link: string
}): Mail {
  return mail({
    subject: `${v.supervisorName} asks for an outside co-supervisor`,
    paragraphs: [
      `${v.supervisorName} wants ${v.name} (${v.organisation}) as co-supervisor of "${v.title}". The reason given:`,
      v.reason,
      "People from outside KMU get an account only after you agree.",
    ],
    button: { label: "Review the request", link: v.link },
  })
}

export function outsideCoSupervisorRefused(v: {
  supervisorName: string
  name: string
  adminName: string
  note: string | null
  link: string
}): Mail {
  return mail({
    subject: `${v.name} was not approved as co-supervisor`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.supervisorName},`,
      `${v.adminName} did not approve ${v.name} as an outside co-supervisor.`,
      ...(v.note ? ["The reason given:", v.note] : []),
    ],
    button: { label: "Open the research", link: v.link },
  })
}

export function outsideCoSupervisorInvitation(v: {
  name: string
  supervisorName: string
  title: string
  link: string
  days: number
}): Mail {
  return mail({
    subject: "You are invited to Research Hub as a co-supervisor",
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `${v.supervisorName} at Khyber Medical University has added you as co-supervisor of "${v.title}". Your account opens this research only: you can read it and comment.`,
    ],
    button: { label: "Set your password", link: v.link },
    after: [
      `This link works for ${v.days} days. If it expires, ask ${v.supervisorName} to request a new one.`,
      `If you are not ${v.name}, ignore this email.`,
    ],
  })
}

export function commentAdded(v: {
  name: string
  authorName: string
  title: string
  body: string
  link: string
}): Mail {
  const excerpt = v.body.length > 300 ? `${v.body.slice(0, 297)}...` : v.body
  return mail({
    subject: `${v.authorName} commented on "${v.title}"`,
    paragraphs: [
      `Assalam-o-Alaikum ${v.name},`,
      `${v.authorName} commented on "${v.title}":`,
      excerpt,
    ],
    button: { label: "Read and reply", link: v.link },
    after: [
      "You get at most one email an hour about comments on this research.",
    ],
  })
}
