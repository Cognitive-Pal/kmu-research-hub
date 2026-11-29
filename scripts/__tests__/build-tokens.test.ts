import { describe, expect, it } from "vitest"
import tokens from "../../design/research-hub-ds/tokens.json"
import { buildTokensCss } from "../build-tokens"

describe("buildTokensCss", () => {
  const css = buildTokensCss(tokens)
  it("defines light colours on :root", () => {
    expect(css).toMatch(/:root\s*{[^}]*--binding:\s*#/)
  })
  it("redefines colours for dark mode in both selectors", () => {
    expect(css).toContain("@media (prefers-color-scheme: dark)")
    expect(css).toContain(':root:not([data-theme="light"])')
    expect(css).toContain(':root[data-theme="dark"]')
  })
  it("includes spacing, radius and font tokens", () => {
    expect(css).toMatch(/--space-4:\s*16px/)
    expect(css).toMatch(/--radius-md:\s*8px/)
    expect(css).toMatch(/--font-serif:\s*"Source Serif 4"/)
  })
})
