import { EMBEDDING_MODEL } from "../ai/workers-ai.server"
import { getResearch, setEmbedding } from "../repos/research.server"
import { embeddingText } from "../repos/similarity.server"
import { registerJobHandler } from "./jobs.server"

/** Stores the research's embedding so later checks find it through the meaning layer. */
registerJobHandler("embed_research", async (p, { db, ports }) => {
  const r = await getResearch(db, String(p.researchId))
  if (!r) return
  const [embedding] = await ports.embedder.embed([
    embeddingText(r.title, r.keywords),
  ])
  if (!embedding) throw new Error("the embedder returned nothing")
  await setEmbedding(db, r.id, embedding, EMBEDDING_MODEL)
})
