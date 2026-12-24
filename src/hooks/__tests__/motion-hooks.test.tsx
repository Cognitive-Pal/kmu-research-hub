// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useCountUp } from "@/hooks/use-count-up"
import { useTypedPlaceholder } from "@/hooks/use-typed-placeholder"

function prefersReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: reduce,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList
  )
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("useTypedPlaceholder", () => {
  const topics = ["knee pain"]

  it("types the examples after the initial text", () => {
    prefersReducedMotion(false)
    const { result } = renderHook(() =>
      useTypedPlaceholder("Search", topics, { delay: 10 })
    )
    expect(result.current).toBe("Search")
    act(() => vi.advanceTimersByTime(5_000))
    expect(topics[0]?.startsWith(result.current)).toBe(true)
    expect(result.current.length).toBeGreaterThan(0)
  })

  it("rests on the initial text while the field has focus", () => {
    prefersReducedMotion(false)
    const { result } = renderHook(() =>
      useTypedPlaceholder("Search", topics, { paused: true, delay: 10 })
    )
    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current).toBe("Search")
  })

  it("never moves under Reduce Motion", () => {
    prefersReducedMotion(true)
    const { result } = renderHook(() =>
      useTypedPlaceholder("Search", topics, { delay: 10 })
    )
    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current).toBe("Search")
  })
})

describe("useCountUp", () => {
  it("shows the final figure under Reduce Motion", () => {
    prefersReducedMotion(true)
    const { result } = renderHook(() => useCountUp(1284))
    expect(result.current).toBe(1284)
  })

  it("starts from zero and lands on the figure", () => {
    prefersReducedMotion(false)
    vi.spyOn(performance, "now").mockReturnValue(0)
    const frames: Array<FrameRequestCallback> = []
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames.push(cb)
      return frames.length
    })
    vi.stubGlobal("cancelAnimationFrame", () => undefined)
    const { result } = renderHook(() => useCountUp(279, { duration: 100 }))
    expect(result.current).toBe(0)
    act(() => frames.shift()?.(50))
    expect(result.current).toBeGreaterThan(0)
    expect(result.current).toBeLessThan(279)
    act(() => frames.shift()?.(100))
    expect(result.current).toBe(279)
  })
})
