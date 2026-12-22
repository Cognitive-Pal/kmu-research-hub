// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TagPicker } from "@/components/rh"

const stroke = { id: "tag_a", name: "Stroke" }
const strokeRehab = { id: "tag_b", name: "Stroke Rehabilitation" }

const type = (value: string) =>
  fireEvent.change(screen.getByRole("combobox"), { target: { value } })

// jsdom has no layout, so it has no scrollIntoView.
Element.prototype.scrollIntoView = vi.fn()
afterEach(cleanup)

describe("TagPicker", () => {
  it("adds a suggestion as a chip and removes it again", async () => {
    const onChange = vi.fn()
    const search = vi.fn(() => Promise.resolve([stroke]))
    const { rerender } = render(
      <TagPicker id="i" value={[]} onChange={onChange} search={search} />
    )
    type("str")
    fireEvent.click(await screen.findByRole("option", { name: "Stroke" }))
    expect(onChange).toHaveBeenLastCalledWith([stroke])
    rerender(
      <TagPicker id="i" value={[stroke]} onChange={onChange} search={search} />
    )
    fireEvent.click(screen.getByRole("button", { name: "Remove Stroke" }))
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it("does not offer a tag already picked", async () => {
    const search = vi.fn(() => Promise.resolve([stroke]))
    render(
      <TagPicker id="i" value={[stroke]} onChange={() => {}} search={search} />
    )
    type("str")
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Press Enter")
    )
    expect(screen.queryByRole("option")).toBeNull()
  })

  it("picks with the arrow keys and Enter, and names the active option", async () => {
    const onChange = vi.fn()
    const search = vi.fn(() => Promise.resolve([stroke, strokeRehab]))
    render(<TagPicker id="i" value={[]} onChange={onChange} search={search} />)
    const input = screen.getByRole("combobox")
    type("str")
    await screen.findByRole("option", { name: "Stroke" })
    fireEvent.keyDown(input, { key: "ArrowDown" })
    fireEvent.keyDown(input, { key: "ArrowDown" })
    expect(input.getAttribute("aria-activedescendant")).toBe(
      screen.getByRole("option", { name: "Stroke Rehabilitation" }).id
    )
    fireEvent.keyDown(input, { key: "Enter" })
    expect(onChange).toHaveBeenLastCalledWith([strokeRehab])
  })

  it("adds typed text with Enter, without submitting the form", () => {
    const onChange = vi.fn()
    render(
      <TagPicker
        id="i"
        value={[]}
        onChange={onChange}
        search={() => Promise.resolve([])}
      />
    )
    type("  Gut   microbiome ")
    // fireEvent returns false when the default action was prevented.
    expect(
      fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" })
    ).toBe(false)
    expect(onChange).toHaveBeenLastCalledWith([
      { id: "", name: "Gut microbiome" },
    ])
  })

  it("uses the list's spelling when the typed text is already there", async () => {
    const onChange = vi.fn()
    const search = vi.fn(() => Promise.resolve([stroke, strokeRehab]))
    render(<TagPicker id="i" value={[]} onChange={onChange} search={search} />)
    type("stroke")
    await screen.findByRole("option", { name: "Stroke" })
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" })
    expect(onChange).toHaveBeenLastCalledWith([stroke])
  })

  it("keeps typed text when the field loses focus", () => {
    const onChange = vi.fn()
    render(
      <TagPicker
        id="i"
        value={[]}
        onChange={onChange}
        search={() => Promise.resolve([])}
      />
    )
    type("Endoscopy")
    fireEvent.blur(screen.getByRole("combobox"))
    expect(onChange).toHaveBeenLastCalledWith([{ id: "", name: "Endoscopy" }])
  })

  it("says so when the search fails", async () => {
    render(
      <TagPicker
        id="i"
        value={[]}
        onChange={() => {}}
        search={() => Promise.reject(new Error("offline"))}
      />
    )
    type("str")
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain(
        "Could not search"
      )
    )
  })
})
