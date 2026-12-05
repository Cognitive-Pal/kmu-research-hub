import { eq, sql } from "drizzle-orm"
import { COMPARED_STAGES } from "@/domain/research"
import { similarityChecks } from "../db/schema.server"
import type { Executor } from "../db/client.server"
import type { Candidate } from "@/domain/scoring"

/** What the meaning layer embeds, for a new title and for stored research alike. */
export const embeddingText = (title: string, keywords: Array<string>) =>
  `${title.trim()}. ${keywords.join(", ")}`

const CANDIDATES_PER_LAYER = 20
const vectorLiteral = (v: Array<number>) =>
  `[${v.map((x) => x.toFixed(6)).join(",")}]`

type CandidateRow = {
  id: string
  title: string
  title_norm: string
  research_code: string | null
  year: number | null
  program_code: string | null
  institute_code: string
  supervisor_name: string | null
  source: "submitted" | "archive"
  wording: number
  cosine: number | null
}

/**
 * The top 20 by trigram wording together with the top 20 by meaning, over the compared set:
 * archive rows plus submitted research past the draft stage. Run inside a transaction, because
 * the similarity threshold is set with set_config(..., true), which lasts only until it ends.
 */
export async function findCandidates(
  ex: Executor,
  input: {
    titleNorm: string
    embedding: Array<number> | null
    excludeId: string | null
  }
): Promise<Array<Candidate>> {
  await ex.execute(
    sql`select set_config('pg_trgm.similarity_threshold', '0.3', true)`
  )
  const stages = sql.join(
    COMPARED_STAGES.map((s) => sql`${s}`),
    sql`, `
  )
  const compared = sql`(r.source = 'archive' or r.stage in (${stages}))
    and (${input.excludeId}::text is null or r.id <> ${input.excludeId})`
  const e = input.embedding ? vectorLiteral(input.embedding) : null
  const rows = await ex.execute<CandidateRow>(sql`
    with wording as (
      select r.id from research r
      where r.title_norm % ${input.titleNorm} and ${compared}
      order by similarity(r.title_norm, ${input.titleNorm}) desc
      limit ${CANDIDATES_PER_LAYER}
    ),
    meaning as (
      select r.id from research r
      where ${e}::text is not null and r.embedding is not null and ${compared}
      order by r.embedding <=> ${e}::vector
      limit ${CANDIDATES_PER_LAYER}
    ),
    ids as (select id from wording union select id from meaning)
    select r.id, r.title, r.title_norm, r.research_code, r.year,
           coalesce(p.code, r.program_label) as program_code,
           i.code as institute_code,
           coalesce(sp.full_name, r.supervisor_name) as supervisor_name,
           r.source,
           similarity(r.title_norm, ${input.titleNorm}) as wording,
           case when ${e}::text is null or r.embedding is null then null
                else 1 - (r.embedding <=> ${e}::vector) end as cosine
    from ids
    join research r on r.id = ids.id
    join institutes i on i.id = r.institute_id
    left join programs p on p.id = r.program_id
    left join profiles sp on sp.id = r.supervisor_id`)
  return rows.rows.map((r) => ({
    id: r.id,
    title: r.title,
    titleNorm: r.title_norm,
    researchCode: r.research_code,
    year: r.year,
    programCode: r.program_code,
    instituteCode: r.institute_code,
    supervisorName: r.supervisor_name,
    source: r.source,
    wording: Number(r.wording),
    cosine: r.cosine === null ? null : Number(r.cosine),
  }))
}

export async function getCheck(ex: Executor, id: string) {
  const [c] = await ex
    .select()
    .from(similarityChecks)
    .where(eq(similarityChecks.id, id))
  return c
}
