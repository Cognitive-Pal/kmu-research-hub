import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import {
  Button,
  Icon,
  ResearchId,
  Select,
  SimilarityBadge,
  SimilarityMeter,
  StatusBadge,
  Team,
} from "@/components/rh"
import type { ReactElement } from "react"

const html = (el: ReactElement) => renderToStaticMarkup(el)

describe("design system components", () => {
  it("renders every icon name without falling back", () => {
    for (const name of Icon.names)
      expect(html(<Icon name={name} />)).toContain("<svg")
    expect(Icon.names).toContain("printer")
    expect(Icon.names).toContain("key")
  })
  it("pairs each similarity band with its fixed word", () => {
    expect(html(<SimilarityBadge score={38} />)).toContain("Original")
    expect(html(<SimilarityBadge score={64} />)).toContain(
      "rh-simbadge--review"
    )
    expect(html(<SimilarityMeter score={91} />)).toContain("Blocked")
  })
  it("follows the rules passed in", () => {
    expect(
      html(<SimilarityBadge score={70} rules={{ warnAt: 50, blockAt: 70 }} />)
    ).toContain("rh-simbadge--blocked")
    expect(
      html(<SimilarityMeter score={10} rules={{ warnAt: 40, blockAt: 70 }} />)
    ).toContain("grid-template-columns:40fr 30fr 30fr")
  })
  it("shows a select's empty option as its value, and a prompt without one", () => {
    const actions = [{ value: "added", label: "Added" }]
    const withAll = [{ value: "", label: "All actions" }, ...actions]
    const shown = html(<Select options={withAll} value="" />)
    expect(shown).toContain("All actions")
    expect(shown).not.toContain("Choose")
    expect(html(<Select options={actions} value="" />)).toContain("Choose")
  })
  it("shows status words", () => {
    expect(html(<StatusBadge status="pending" />)).toContain(
      "Pending verification"
    )
    expect(html(<StatusBadge status="accepted">Active</StatusBadge>)).toContain(
      "Active"
    )
  })
  it("sets Research IDs in the mono stamp", () => {
    expect(html(<ResearchId value="IPMR-DPT-2026-045" />)).toContain(
      "IPMR-DPT-2026-045"
    )
  })
  it("disables a loading button", () => {
    expect(html(<Button loading>Save</Button>)).toContain("disabled")
  })
  it("lists every team member", () => {
    const members = Array.from({ length: 18 }, (_, i) => ({
      name: `Student ${i + 1}`,
      role: "Student",
      status: "joined" as const,
    }))
    const out = html(<Team members={members} />)
    expect(out).toContain("Student 1")
    expect(out).toContain("Student 18")
  })
})
