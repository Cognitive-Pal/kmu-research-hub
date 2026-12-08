import { useEffect, useImperativeHandle, useRef } from "react"
import type { Ref } from "react"

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string
      callback: (token: string) => void
      "expired-callback": () => void
      "error-callback": () => void
      theme: "auto"
    }
  ) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
let loading: Promise<TurnstileApi> | undefined

/** Loads Cloudflare's script once, only on pages that show the widget. */
function loadTurnstile(): Promise<TurnstileApi> {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script")
    s.src = SCRIPT
    s.async = true
    s.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error())
    s.onerror = () => {
      loading = undefined
      reject(new Error("Turnstile did not load"))
    }
    document.head.appendChild(s)
  })
  return loading
}

export type TurnstileHandle = { reset: () => void }

/** The bot check. Hands back a fresh token, or null when it expires; tokens work once, so reset after use. */
export function Turnstile({
  siteKey,
  onToken,
  ref,
}: {
  /** Until the key arrives the box stays empty. */
  siteKey: string | undefined
  onToken: (token: string | null) => void
  ref?: Ref<TurnstileHandle>
}) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const callback = useRef(onToken)
  callback.current = onToken

  useImperativeHandle(ref, () => ({
    reset: () => {
      callback.current(null)
      if (widget.current) window.turnstile?.reset(widget.current)
    },
  }))

  useEffect(() => {
    if (!siteKey) return
    let cancelled = false
    loadTurnstile()
      .then((api) => {
        if (cancelled || !box.current) return
        widget.current = api.render(box.current, {
          sitekey: siteKey,
          callback: (t) => callback.current(t),
          "expired-callback": () => callback.current(null),
          "error-callback": () => callback.current(null),
          theme: "auto",
        })
      })
      .catch(() => callback.current(null))
    return () => {
      cancelled = true
      if (widget.current) window.turnstile?.remove(widget.current)
      widget.current = null
    }
  }, [siteKey])

  return <div ref={box} className="turnstile" />
}
