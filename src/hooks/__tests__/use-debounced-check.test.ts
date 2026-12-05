import { describe, expect, it } from "vitest"
import { checkReducer, initialCheckState } from "@/hooks/use-debounced-check"

describe("checkReducer", () => {
  it("ignores a response that arrives after a newer request", () => {
    let s = checkReducer(initialCheckState, { type: "request" }) // seq 1
    s = checkReducer(s, { type: "request" }) // seq 2
    s = checkReducer(s, {
      type: "response",
      seq: 1,
      result: { overall: 10 } as never,
    })
    expect(s.result).toBeNull()
    s = checkReducer(s, {
      type: "response",
      seq: 2,
      result: { overall: 64 } as never,
    })
    expect(s.result).toMatchObject({ overall: 64 })
    expect(s.pending).toBe(false)
  })

  it("keeps the last result while a newer request runs, and drops stale errors", () => {
    let s = checkReducer(initialCheckState, { type: "request" })
    s = checkReducer(s, {
      type: "response",
      seq: 1,
      result: { overall: 30 } as never,
    })
    s = checkReducer(s, { type: "request" })
    expect(s).toMatchObject({ pending: true, result: { overall: 30 } })
    s = checkReducer(s, { type: "request" })
    s = checkReducer(s, { type: "error", seq: 2, message: "late" })
    expect(s.error).toBeNull()
    s = checkReducer(s, { type: "error", seq: 3, message: "Check failed" })
    expect(s).toMatchObject({ pending: false, error: "Check failed" })
  })
})
