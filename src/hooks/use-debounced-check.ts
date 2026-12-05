import { useEffect, useReducer, useRef } from "react"
import { normaliseTitle } from "@/domain/text"

export type CheckState<T> = {
  /** Number of the latest request; only its answer is applied. */
  seq: number
  pending: boolean
  result: T | null
  error: string | null
}
export type CheckAction<T> =
  | { type: "request" }
  | { type: "response"; seq: number; result: T }
  | { type: "error"; seq: number; message: string }

export const initialCheckState: CheckState<never> = {
  seq: 0,
  pending: false,
  result: null,
  error: null,
}

/** The last request wins: an answer to an older request is dropped. */
export function checkReducer<T>(
  s: CheckState<T>,
  a: CheckAction<T>
): CheckState<T> {
  if (a.type === "request")
    return { ...s, seq: s.seq + 1, pending: true, error: null }
  if (a.seq !== s.seq) return s
  if (a.type === "response")
    return { ...s, pending: false, result: a.result, error: null }
  return { ...s, pending: false, error: a.message }
}

const MIN_TITLE = 10

/**
 * Runs `check` 800 ms after the title or keywords stop changing, only when the normalised
 * title or the keywords differ from the last check and the title has at least 10 characters.
 */
export function useDebouncedCheck<T>(
  input: { title: string; keywords: Array<string> },
  check: (input: { title: string; keywords: Array<string> }) => Promise<T>,
  opts: { initial?: T | null; delayMs?: number } = {}
) {
  const [state, dispatch] = useReducer(checkReducer<T>, {
    ...initialCheckState,
    result: opts.initial ?? null,
  })
  const seq = useRef(0)
  const checkRef = useRef(check)
  checkRef.current = check
  const keywordsKey = input.keywords.join("\n").toLowerCase()
  const key = `${normaliseTitle(input.title)}\n${keywordsKey}`
  const lastKey = useRef(opts.initial ? key : null)

  useEffect(() => {
    if (input.title.trim().length < MIN_TITLE || key === lastKey.current) return
    const timer = setTimeout(() => {
      lastKey.current = key
      const mine = ++seq.current
      dispatch({ type: "request" })
      checkRef.current({ title: input.title, keywords: input.keywords }).then(
        (result) => dispatch({ type: "response", seq: mine, result }),
        (e: unknown) =>
          dispatch({
            type: "error",
            seq: mine,
            message: e instanceof Error ? e.message : "The check did not run.",
          })
      )
    }, opts.delayMs ?? 800)
    return () => clearTimeout(timer)
    // `key` covers the title and keywords; the latest values are read when the timer fires.
  }, [key, opts.delayMs])

  return state
}
