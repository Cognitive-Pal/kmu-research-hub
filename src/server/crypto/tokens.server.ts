import { WORDS } from "./words.server"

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

/** Uniform integer in [0, max) without modulo bias. */
function uniform(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max
  for (;;) {
    const [x] = crypto.getRandomValues(new Uint32Array(1))
    if (x! < limit) return x! % max
  }
}

/** Slip password like PINE-7341-RIVER: easy to read aloud and type. */
export function oneTimePassword(): string {
  const word = () => WORDS[uniform(WORDS.length)]!.toUpperCase()
  return `${word()}-${String(uniform(10000)).padStart(4, "0")}-${word()}`
}
