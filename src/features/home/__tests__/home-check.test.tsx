// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { HomeCheck } from "@/features/home/home-check"

vi.mock("@/components/rh/Button", () => ({
  Button: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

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

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("HomeCheck under Reduce Motion", () => {
  beforeEach(() => prefersReducedMotion(true))

  it("opens on the original example", () => {
    render(<HomeCheck />)
    expect(
      screen.getByRole("button", { name: "An original idea", pressed: true })
    ).toBeTruthy()
    expect(screen.getByText("Looks original")).toBeTruthy()
  })

  it("shows the band, matches and layer scores of the example picked", () => {
    render(<HomeCheck />)
    fireEvent.click(screen.getByRole("button", { name: "Already studied" }))
    expect(
      screen.getByRole("button", { name: "Already studied", pressed: true })
    ).toBeTruthy()
    expect(
      screen.getByText("Blocked: very similar research exists")
    ).toBeTruthy()
    expect(screen.getAllByText("91%").length).toBeGreaterThan(0)
    expect(
      screen.getByText(/Oswestry Disability Index in patients/)
    ).toBeTruthy()
  })

  it("never uses the word plagiarism", () => {
    const { container } = render(<HomeCheck />)
    expect(container.textContent).not.toMatch(/plagiari/i)
  })
})

describe("HomeCheck with motion", () => {
  it("types the title, checks it, then lands the result", () => {
    prefersReducedMotion(false)
    vi.useFakeTimers()
    render(<HomeCheck />)
    fireEvent.click(screen.getByRole("button", { name: "Already studied" }))
    expect(screen.getByText("Checking similarity")).toBeTruthy()
    // Each step of the run schedules the next one after React renders it.
    for (let i = 0; i < 100; i++) act(() => vi.advanceTimersByTime(50))
    expect(screen.queryByText("Checking similarity")).toBeNull()
    expect(
      screen.getByText("Blocked: very similar research exists")
    ).toBeTruthy()
  })
})
