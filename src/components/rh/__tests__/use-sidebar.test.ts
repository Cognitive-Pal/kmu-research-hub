// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { expect, it } from "vitest"
import { SIDEBAR_SCRIPT, useSidebar } from "../use-sidebar"

it("collapses to icons, remembers it for the next page load and expands again", () => {
  const { result } = renderHook(() => useSidebar())
  expect(result.current.icons).toBe(false)
  act(() => result.current.toggle())
  expect(result.current.icons).toBe(true)

  delete document.documentElement.dataset.sidebar
  new Function(SIDEBAR_SCRIPT)()
  expect(document.documentElement.dataset.sidebar).toBe("icons")

  act(() => result.current.toggle())
  expect(result.current.icons).toBe(false)
  delete document.documentElement.dataset.sidebar
  new Function(SIDEBAR_SCRIPT)()
  expect(document.documentElement.dataset.sidebar).toBeUndefined()
})
