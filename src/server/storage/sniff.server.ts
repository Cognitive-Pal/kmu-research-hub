export type FileType = "application/pdf" | "image/jpeg" | "image/png"

/** Detects the real file type from its first bytes, so a renamed file cannot pass as a PDF. */
export function sniffType(h: Uint8Array): FileType | null {
  if (
    h[0] === 0x25 &&
    h[1] === 0x50 &&
    h[2] === 0x44 &&
    h[3] === 0x46 &&
    h[4] === 0x2d
  )
    return "application/pdf"
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return "image/jpeg"
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47)
    return "image/png"
  return null
}
