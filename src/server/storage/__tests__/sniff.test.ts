import { describe, expect, it } from "vitest"
import { sniffType } from "@/server/storage/sniff.server"

const b = (...xs: Array<number>) => new Uint8Array(xs)

describe("sniffType", () => {
  it("recognises PDF, JPEG and PNG by magic bytes", () => {
    expect(sniffType(new TextEncoder().encode("%PDF-1.7"))).toBe(
      "application/pdf"
    )
    expect(sniffType(b(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg")
    expect(sniffType(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(
      "image/png"
    )
  })
  it("rejects anything else, including a renamed file", () => {
    expect(sniffType(new TextEncoder().encode("PK\u0003\u0004"))).toBeNull()
    expect(sniffType(b())).toBeNull()
  })
})
