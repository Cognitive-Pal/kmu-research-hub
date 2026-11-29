import type { EmbedderPort } from "../ports.server"

export const EMBEDDING_MODEL = "@cf/baai/bge-m3"
export const EMBEDDING_DIMS = 1024

/** Runs on our own Worker, so titles never leave Cloudflare for an outside AI service. */
export function workersAiEmbedder(ai: Ai): EmbedderPort {
  return {
    async embed(texts) {
      const out = (await ai.run(EMBEDDING_MODEL, { text: texts })) as {
        data?: Array<Array<number>>
        response?: Array<Array<number>>
      }
      const vectors = out.data ?? out.response
      if (
        vectors?.length !== texts.length ||
        vectors[0]?.length !== EMBEDDING_DIMS
      )
        throw new Error("[ai] unexpected embedding output")
      return vectors.map(unit)
    },
  }
}

export function unit(v: Array<number>): Array<number> {
  const n = Math.hypot(...v) || 1
  return v.map((x) => x / n)
}
