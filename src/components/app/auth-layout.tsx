import { MobileTopBar, Wordmark } from "@/components/rh"
import type { ReactNode } from "react"

export type AuthLayoutProps = {
  pitch: string
  side?: ReactNode
  wide?: boolean
  children: ReactNode
}

/** Two columns on a computer (pitch left, form right); the form alone under a top bar on a phone. */
export function AuthLayout({ pitch, side, wide, children }: AuthLayoutProps) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Wordmark link={{ to: "/" }} />
        <div className="auth-pitch">
          <p className="auth-quote">{pitch}</p>
          {side}
        </div>
        <p className="auth-foot">
          Khyber Medical University. Pilot at IPMR and the Peshawar Institute of
          Cardiology.
        </p>
      </aside>
      <div className="auth-top">
        <MobileTopBar />
      </div>
      <main className="auth-main">
        <div className={wide ? "auth-card auth-card--wide" : "auth-card"}>
          {children}
        </div>
      </main>
    </div>
  )
}
