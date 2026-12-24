import { useEffect, useState } from "react"
import { useReducedMotion } from "./use-reduced-motion"

const TYPE_MS = 65
const ERASE_MS = 18
const HOLD_MS = 1900
const GAP_MS = 380

/**
 * A placeholder that types example searches one after another, starting from `initial`.
 * It rests on `initial` while `paused` (the field has focus) and under Reduce Motion.
 */
export function useTypedPlaceholder(
  initial: string,
  examples: Array<string>,
  { paused = false, delay = 3000 } = {}
): string {
  const reduce = useReducedMotion()
  const [text, setText] = useState(initial)
  useEffect(() => {
    if (reduce || paused || !examples.length) {
      setText(initial)
      return
    }
    let timer: ReturnType<typeof setTimeout>
    let word = initial
    let next = 0
    const erase = (n: number) => {
      setText(word.slice(0, n))
      if (n > 0) timer = setTimeout(() => erase(n - 1), ERASE_MS)
      else {
        word = examples[next++ % examples.length] ?? initial
        timer = setTimeout(() => type(1), GAP_MS)
      }
    }
    const type = (n: number) => {
      setText(word.slice(0, n))
      if (n < word.length) timer = setTimeout(() => type(n + 1), TYPE_MS)
      else timer = setTimeout(() => erase(n), HOLD_MS)
    }
    timer = setTimeout(() => erase(initial.length), delay)
    return () => clearTimeout(timer)
  }, [initial, examples, paused, delay, reduce])
  return text
}
