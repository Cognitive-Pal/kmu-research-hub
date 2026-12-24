import { useSyncExternalStore } from "react"

const QUERY = "(prefers-reduced-motion: reduce)"

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => undefined
  const mq = window.matchMedia(QUERY)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}

/**
 * True when the person asked for less motion. The server, and a browser that cannot tell,
 * count as asking: scripted motion only starts where we know it is welcome.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () =>
      typeof window.matchMedia !== "function" ||
      window.matchMedia(QUERY).matches,
    () => true
  )
}
