// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SearchBar } from "@/components/rh"

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("SearchBar", () => {
  it("searches once typing pauses when live", () => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    render(<SearchBar size="md" label="Search" live onSearch={onSearch} />)
    const input = screen.getByRole("searchbox")
    fireEvent.change(input, { target: { value: "abb" } })
    fireEvent.change(input, { target: { value: "abbott " } })
    expect(onSearch).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(onSearch).toHaveBeenCalledExactlyOnceWith("abbott")
  })

  it("waits for Enter when not live", () => {
    vi.useFakeTimers()
    const onSearch = vi.fn()
    render(<SearchBar size="md" label="Search" onSearch={onSearch} />)
    const input = screen.getByRole("searchbox")
    fireEvent.change(input, { target: { value: "pic" } })
    vi.advanceTimersByTime(300)
    expect(onSearch).not.toHaveBeenCalled()
    fireEvent.submit(input)
    expect(onSearch).toHaveBeenCalledWith("pic")
  })
})
