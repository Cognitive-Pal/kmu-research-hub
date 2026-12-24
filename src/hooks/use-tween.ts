import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "./use-reduced-motion"

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, t), 3)

/** `target`, eased from the value shown before whenever it changes. Reduce Motion jumps straight to it. */
export function useTween(target: number, duration = 1000): number {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(target)
  const shown = useRef(target)
  useEffect(() => {
    const from = shown.current
    if (reduce || from === target) {
      shown.current = target
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = (now - start) / duration
      shown.current = Math.round(from + (target - from) * easeOutCubic(t))
      setValue(shown.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, duration, reduce])
  return value
}
