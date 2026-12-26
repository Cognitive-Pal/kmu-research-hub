const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
const fromBase64 = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("")

/** 128 random bits, base64url: invitation and similar link tokens. */
export const randomToken = () =>
  base64Url(crypto.getRandomValues(new Uint8Array(16)))

/** HMAC-SHA-256 with TOKEN_PEPPER, hex. Only this hash is stored. */
export async function hashToken(
  token: string,
  pepperBase64: string
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    fromBase64(pepperBase64),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  return toHex(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token))
  )
}
