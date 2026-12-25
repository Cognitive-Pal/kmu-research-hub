// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { HomeShelf } from "@/features/home/home-shelf"
import type { LibraryResult } from "@/features/library/library.queries"

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}))

afterEach(cleanup)

const emptyLibrary = {
  results: [],
  libraryTotal: 0,
} as unknown as LibraryResult

describe("HomeShelf with an empty library", () => {
  it("still draws the shelf, as outlines nobody can open", () => {
    const { container } = render(<HomeShelf result={emptyLibrary} />)
    const outlines = container.querySelectorAll(".front-spine--ghost")
    expect(outlines.length).toBeGreaterThan(0)
    expect(
      container.querySelectorAll(".front-shelf a.front-spine")
    ).toHaveLength(0)
  })

  it("says the shelf fills as theses are added and points to registering", () => {
    render(<HomeShelf result={emptyLibrary} />)
    expect(screen.getByText(/No theses on the shelf yet/)).toBeTruthy()
    expect(
      screen.getByRole("link", { name: "Register your research" })
    ).toBeTruthy()
  })
})
