import { useReducer, useRef, useState } from "react"
import { normaliseTitle } from "@/domain/text"
import { isAppError } from "@/lib/app-error"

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

export const MIN_TITLE = 10

type CheckInput = { title: string; keywords: Array<string> }

/** Same title (after normalising) and same keywords give the same check. */
const keyOf = (input: CheckInput) =>
  `${normaliseTitle(input.title)}\n${input.keywords.join("\n").toLowerCase()}`

/**
 * Runs the similarity check when the student asks for it (a button or Enter in the title).
 * `stale` is true when the title or keywords changed after the last check.
 * `run` returns a field error instead of checking when the title is too short.
 */
export function useTitleCheck<T>(
  input: CheckInput,
  check: (input: CheckInput) => Promise<T>,
  opts: { initial?: T | null } = {}
) {
  const [state, dispatch] = useReducer(checkReducer<T>, {
    ...initialCheckState,
    result: opts.initial ?? null,
  })
  const seq = useRef(0)
  const key = keyOf(input)
  const [checkedKey, setCheckedKey] = useState(opts.initial ? key : null)

  function run(): string | null {
    if (input.title.trim().length < MIN_TITLE)
      return `Write at least ${MIN_TITLE} characters of your title to check it.`
    const mine = ++seq.current
    dispatch({ type: "request" })
    check(input).then(
      (result) => {
        // Only a check that answered counts: after a failure the old result is out of date.
        if (mine === seq.current) setCheckedKey(key)
        dispatch({ type: "response", seq: mine, result })
      },
      (e: unknown) => {
        // Not one of our errors: the request never got a proper answer (offline, a dropped
        // connection, a server restart). Keep the cause in the console for whoever debugs it.
        if (!isAppError(e)) console.error("[title-check]", e)
        dispatch({
          type: "error",
          seq: mine,
          message: isAppError(e)
            ? e.message
            : "We could not reach Research Hub. Check your connection, then try again.",
        })
      }
    )
    return null
  }

  const stale = state.result !== null && checkedKey !== key
  return { ...state, stale, run }
}
