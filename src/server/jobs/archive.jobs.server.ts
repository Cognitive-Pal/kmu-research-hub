import { EMBEDDING_MODEL } from "../ai/workers-ai.server"
import { unembedded } from "../repos/archive.server"
import { setEmbedding } from "../repos/research.server"
import { embeddingText } from "../repos/similarity.server"
import { registerJobHandler } from "./jobs.server"

/** Texts per embedder call. */
const EMBED_CHUNK = 100

/** Embeds a batch of imported archive rows, so the title check compares new titles with them. */
registerJobHandler("archive_embed_batch", async (p, { db, ports }) => {
  const rows = await unembedded(db, p.ids as Array<string>)
  for (let i = 0; i < rows.length; i += EMBED_CHUNK) {
    const chunk = rows.slice(i, i + EMBED_CHUNK)
    const vectors = await ports.embedder.embed(
      chunk.map((r) => embeddingText(r.title, r.keywords))
    )
    if (vectors.length !== chunk.length)
      throw new Error("the embedder returned the wrong number of vectors")
    for (const [j, r] of chunk.entries())
      await setEmbedding(db, r.id, vectors[j]!, EMBEDDING_MODEL)
  }
})
