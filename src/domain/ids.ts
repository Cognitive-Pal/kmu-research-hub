export type IdPrefix =
  | "ins"
  | "prg"
  | "mem"
  | "res"
  | "rmb"
  | "sreq"
  | "chk"
  | "cmt"
  | "evt"
  | "fil"
  | "imp"
  | "job"
  | "aud"
  | "sle"
  | "slu"
  | "csr"
  | "rv"
  | "inv"
  | "tag"
  | "msg"
  | "usr"
  | "ses"
  | "acc"
  | "ver"

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz"

/** 26 base-36 characters ≈ 134 bits of randomness. */
export function newId(prefix: IdPrefix): string {
  const bytes = crypto.getRandomValues(new Uint8Array(26))
  let out = ""
  for (const b of bytes) out += ALPHABET[b % 36]
  return `${prefix}_${out}`
}
