// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Combobox } from "@/components/rh"

const institutes = [
  {
    value: "ins_1",
    label: "Ayub Medical College (AMC)",
    keywords: "Abbottabad",
  },
  { value: "ins_2", label: "Govt. College of Nursing, Bannu (GCN)" },
  { value: "ins_3", label: "Govt. College of Nursing, Kohat (GCN2)" },
]

/** Opens the list with the arrow key, then types: jsdom's change event alone does not open it. */
function type(value: string) {
  const input = screen.getByRole("combobox")
  fireEvent.keyDown(input, { key: "ArrowDown" })
  fireEvent.change(input, { target: { value } })
}

Element.prototype.scrollIntoView = vi.fn()
afterEach(cleanup)

describe("Combobox", () => {
  it("shows the chosen option's label", () => {
    render(<Combobox id="i" options={institutes} value="ins_2" />)
    expect(screen.getByRole("combobox")).toHaveProperty(
      "value",
      "Govt. College of Nursing, Bannu (GCN)"
    )
  })

  it("narrows the options to those matching what is typed, and picks one", async () => {
    const onValueChange = vi.fn()
    render(
      <Combobox
        id="i"
        options={institutes}
        value=""
        onValueChange={onValueChange}
      />
    )
    type("nursing koh")
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1))
    fireEvent.click(
      screen.getByRole("option", {
        name: "Govt. College of Nursing, Kohat (GCN2)",
      })
    )
    expect(onValueChange).toHaveBeenLastCalledWith("ins_3")
  })

  it("matches the keywords too", async () => {
    render(<Combobox id="i" options={institutes} value="" />)
    type("abbott")
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1))
    expect(screen.getByRole("option").textContent).toContain("Ayub")
  })

  it("leaves the searching to the caller when given onSearch, and shows a footer", async () => {
    const onSearch = vi.fn()
    render(
      <Combobox
        id="i"
        options={institutes}
        value=""
        onSearch={onSearch}
        footer="Showing 3 of 279."
      />
    )
    type("zzz")
    expect(onSearch).toHaveBeenLastCalledWith("zzz")
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(3))
    expect(screen.getByText("Showing 3 of 279.")).toBeTruthy()
  })

  it("says so when nothing matches", async () => {
    render(
      <Combobox
        id="i"
        options={institutes}
        value=""
        empty="No institute matches."
      />
    )
    type("zzz")
    expect(await screen.findByText("No institute matches.")).toBeTruthy()
  })
})
