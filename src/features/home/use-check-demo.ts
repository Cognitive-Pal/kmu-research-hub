import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { CHECK_EXAMPLES, checkExample } from "./check-examples"

export type DemoPhase = "typing" | "checking" | "done"

/** One run: the title types in, the three checks scan, the result lands. The chip timer spans the whole cycle. */
export const DEMO_CYCLE_MS = 8000
const TYPE_STEP_MS = 18
const CHARS_PER_STEP = 3
const BEFORE_CHECK_MS = 260
const CHECK_MS = 1150

/**
 * Drives the homepage check demo. It plays the examples in turn while it is on screen,
 * until the person picks one; under Reduce Motion a pick shows its result at once.
 */
export function useCheckDemo(visible: boolean) {
  const reduce = useReducedMotion()
  const [pick, setPick] = useState(0)
  const [shown, setShown] = useState(0)
  const [phase, setPhase] = useState<DemoPhase>("done")
  const [typed, setTyped] = useState(0)
  const [auto, setAuto] = useState(true)
  const pickedAt = useRef(0)

  const choose = (i: number, byPerson: boolean) => {
    if (byPerson) setAuto(false)
    setPick(i)
    pickedAt.current = performance.now()
    if (reduce) {
      setShown(i)
      setPhase("done")
      return
    }
    setTyped(0)
    setPhase("typing")
  }

  useEffect(() => {
    if (phase === "done") return
    const length = checkExample(pick).title.length
    const t =
      phase === "typing"
        ? setTimeout(
            () =>
              typed < length
                ? setTyped(Math.min(length, typed + CHARS_PER_STEP))
                : setPhase("checking"),
            typed < length ? TYPE_STEP_MS : BEFORE_CHECK_MS
          )
        : setTimeout(() => {
            setShown(pick)
            setPhase("done")
          }, CHECK_MS)
    return () => clearTimeout(t)
  }, [phase, typed, pick])

  const playing = auto && visible && !reduce
  useEffect(() => {
    if (!playing || phase !== "done") return
    if (!pickedAt.current) pickedAt.current = performance.now()
    const left = DEMO_CYCLE_MS - (performance.now() - pickedAt.current)
    const t = setTimeout(
      () => choose((pick + 1) % CHECK_EXAMPLES.length, false),
      Math.max(0, left)
    )
    return () => clearTimeout(t)
  }, [playing, phase, pick])

  const example = checkExample(pick)
  return {
    pick,
    phase,
    playing,
    title: phase === "typing" ? example.title.slice(0, typed) : example.title,
    result: checkExample(shown),
    choose: (i: number) => choose(i, true),
  }
}
