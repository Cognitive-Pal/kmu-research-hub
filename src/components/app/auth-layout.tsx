import { MobileTopBar, Wordmark } from "@/components/rh"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { ReactNode } from "react"

const VIEWPORT = "auth-viewport"

/** Back to the top of the form after a step changes in place (a route change does this itself). */
export function scrollAuthToTop() {
  window.scrollTo(0, 0)
  document.querySelector(`.${VIEWPORT}`)?.scrollTo(0, 0)
}

export type AuthLayoutProps = {
  pitch: string
  side?: ReactNode
  wide?: boolean
  children: ReactNode
}

/**
 * Two columns on a computer (pitch left, form right) where only the form scrolls; the form
 * alone under a top bar on a phone, where the page scrolls.
 */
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
      <ScrollArea
        className="auth-scroll"
        viewport={{
          className: VIEWPORT,
          "data-scroll-restoration-id": "auth-main",
        }}
      >
        <main className="auth-main">
          <div className={wide ? "auth-card auth-card--wide" : "auth-card"}>
            {children}
          </div>
        </main>
      </ScrollArea>
    </div>
  )
}
