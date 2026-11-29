import { createPortal } from "react-dom"
import { Wordmark } from "@/components/rh"

export type SlipData = {
  name: string
  designation: string
  instituteCode: string
  signInAt: string
  email: string
  password: string
  expiresOn: string
}

const footnote = (s: SlipData) =>
  `Works once, until ${s.expiresOn}. The first time you sign in you choose your own password, and this one stops working.`

/** The slip an admin hands over. Shown once; the password is never stored. */
export function SignInSlip({ slip }: { slip: SlipData }) {
  return (
    <div className="slip">
      <div className="slip__top">
        <Wordmark />
        <span>
          Sign-in slip
          <br />
          Keep it private
        </span>
      </div>
      <dl>
        <dt>Name</dt>
        <dd>
          {slip.name}, {slip.designation}, {slip.instituteCode}
        </dd>
        <dt>Sign in at</dt>
        <dd>{slip.signInAt}</dd>
        <dt>Sign-in name</dt>
        <dd className="rh-mono">{slip.email}</dd>
        <dt>One-time password</dt>
        <dd className="otp">{slip.password}</dd>
      </dl>
      <p className="slip__foot">{footnote(slip)}</p>
    </div>
  )
}

/** Plain text for "Copy details", e.g. to paste into a message. */
export const slipText = (s: SlipData) =>
  [
    `Research Hub sign-in for ${s.name}, ${s.designation}, ${s.instituteCode}`,
    `Sign in at: ${s.signInAt}`,
    `Sign-in name: ${s.email}`,
    `One-time password: ${s.password}`,
    footnote(s),
  ].join("\n")

/** Hidden on screen; when printing, the only thing on the page: 4 slips per A4 sheet with cut lines. */
export function PrintableSlips({ slips }: { slips: Array<SlipData> }) {
  if (typeof document === "undefined") return null
  const pages: Array<Array<SlipData>> = []
  for (let i = 0; i < slips.length; i += 4) pages.push(slips.slice(i, i + 4))
  return createPortal(
    <div className="slip-print" aria-hidden="true">
      {pages.map((page, i) => (
        <div key={i} className="slip-print__page">
          {page.map((s) => (
            <SignInSlip key={s.email} slip={s} />
          ))}
        </div>
      ))}
    </div>,
    document.body
  )
}
