import { EMBEDDING_DIMS, unit } from "./workers-ai.server"
import type { EmbedderPort } from "../ports.server"

/** Hashes character trigrams into 1,024 buckets and normalises, so similar strings get close vectors. */
export function fakeEmbedder(): EmbedderPort {
  return {
    async embed(texts) {
      return texts.map((t) => {
        const v = new Array<number>(EMBEDDING_DIMS).fill(0)
        const s = ` ${t.toLowerCase()} `
        for (let i = 0; i < s.length - 2; i++) {
          let h = 2166136261
          for (const ch of s.slice(i, i + 3))
            h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
          v[Math.abs(h) % EMBEDDING_DIMS]! += 1
        }
        return unit(v)
      })
    },
  }
}
