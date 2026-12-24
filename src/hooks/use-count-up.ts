import { useEffect, useState } from "react"
import { useReducedMotion } from "./use-reduced-motion"

/** Pages that hydrate later than this show their figures at once: a count-up after a slow load only gets in the way. */
const LATE_MS = 1500

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

/**
 * Counts from `from` to `to` once, shortly after the page loads.
 * The server and Reduce Motion render `to` straight away.
 */
export function useCountUp(
  to: number,
  { from = 0, delay = 0, duration = 1600 } = {}
): number {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(to)
  useEffect(() => {
    if (reduce || performance.now() > LATE_MS) {
      setValue(to)
      return
    }
    let frame = 0
    const start = performance.now() + delay
    const step = (now: number) => {
      const t = Math.max(0, (now - start) / duration)
      setValue(Math.round(from + (to - from) * easeOutExpo(t)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    setValue(from)
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [to, from, delay, duration, reduce])
  return value
}
