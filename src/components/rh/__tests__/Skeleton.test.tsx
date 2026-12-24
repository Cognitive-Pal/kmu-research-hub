import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Person, SkelFill, SkelText, SkeletonScope } from "@/components/rh"
import type { ReactElement } from "react"

const html = (el: ReactElement) => renderToStaticMarkup(el)

describe("skeleton placeholders", () => {
  it("show loaded data as it is outside a skeleton", () => {
    expect(html(<SkelText>Ayesha Khan</SkelText>)).toBe("Ayesha Khan")
    expect(
      html(
        <SkelFill>
          <b>12</b>
        </SkelFill>
      )
    ).toBe("<b>12</b>")
    expect(html(<Person name="Ayesha Khan" />)).not.toContain("rh-skel")
  })
  it("shimmer inside a skeleton scope, keeping the sample text for size", () => {
    const text = html(
      <SkeletonScope>
        <SkelText>Ayesha Khan</SkelText>
      </SkeletonScope>
    )
    expect(text).toContain('class="rh-skel-text"')
    expect(text).toContain("Ayesha Khan")
    expect(
      html(
        <SkeletonScope>
          <Person name="Ayesha Khan" sub="DPT" />
        </SkeletonScope>
      )
    ).toMatch(/rh-skel-fill.*rh-skel-text.*rh-skel-text/)
  })
})
